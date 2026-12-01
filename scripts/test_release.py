"""Unit tests for release.py (run by `mise run release:test`)."""

import os
import shutil
import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest import mock

import release
from release import batch_changelog, changie_version, tag, train
from repo import ROOT
from testdata import Release


class ChangieVersionTest(unittest.TestCase):
    def test_passes_semver_through_and_moves_a_recut_into_build_metadata(self) -> None:
        for version, semver in Release.CHANGIE_VERSIONS:
            with self.subTest(version=version):
                self.assertEqual(changie_version(version), semver)


class BatchChangelogTest(unittest.TestCase):
    def test_a_recut_keeps_its_four_segment_name_and_the_changelog_runs_newest_first(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            changes = root / ".changes"
            (changes / "unreleased").mkdir(parents=True)
            shutil.copy(ROOT / ".changie.yaml", root)
            (changes / "header.tpl.md").write_text(Release.HEADER, encoding="utf-8")
            (changes / "unreleased" / "fix.yaml").write_text(Release.FRAGMENT, encoding="utf-8")
            for version, text in Release.RELEASED.items():
                (changes / f"{version}.md").write_text(text, encoding="utf-8")
            with (
                mock.patch("repo.ROOT", root),
                mock.patch.object(release, "CHANGES", changes),
                mock.patch.object(release, "CHANGELOG", root / "CHANGELOG.md"),
            ):
                batch_changelog(Release.RECUT)
            recut = (changes / f"{Release.RECUT}.md").read_text(encoding="utf-8")
            changelog = (root / "CHANGELOG.md").read_text(encoding="utf-8")
            self.assertTrue(recut.startswith(f"## {Release.RECUT} - "))
            self.assertEqual(list(changes.glob("*+*")), [])
            headings = [line.split()[1] for line in changelog.splitlines() if line[:3] == "## "]
            self.assertEqual(tuple(headings), Release.NEWEST_FIRST)


class TagTest(unittest.TestCase):
    def patches(self, version: str, parent: str, tags: tuple[str, ...], green: bool) -> ExitStack:
        """The release state around a batch commit; the stack's gh mock records the calls."""
        versions = {Release.SHA: version, f"{Release.SHA}^1": parent}
        stack = ExitStack()
        stack.enter_context(mock.patch.dict(os.environ, {"RELEASE_SHA": Release.SHA}))
        stack.enter_context(mock.patch.object(release, "package_version", versions.__getitem__))
        stack.enter_context(mock.patch.object(release, "release_tags", return_value=list(tags)))
        stack.enter_context(mock.patch.object(release, "ci_passed", return_value=green))
        stack.enter_context(mock.patch.object(release, "app_token", return_value="token"))
        stack.enter_context(mock.patch.object(release, "summary"))
        return stack

    def test_tags_only_a_new_batch_commit(self) -> None:
        for version, parent, tags, tagged in Release.TAGS:
            with (
                self.subTest(version=version, parent=parent, tags=tags),
                self.patches(version, parent, tags, green=True),
                mock.patch.object(release, "gh") as gh,
            ):
                tag()
                expected = [args for each in tagged for args in Release.tag_calls(each)]
                self.assertEqual([call.args for call in gh.call_args_list], expected)

    def test_fails_without_tagging_a_batch_behind_the_newest_tag_or_without_green_ci(self) -> None:
        for version, parent, tags, green in Release.TAG_FAILURES:
            with (
                self.subTest(tags=tags, green=green),
                self.patches(version, parent, tags, green),
                mock.patch.object(release, "gh") as gh,
                self.assertRaises(SystemExit),
            ):
                tag()
            gh.assert_not_called()


class TrainTest(unittest.TestCase):
    def patches(self, main_version: str, tags: tuple[str, ...]) -> ExitStack:
        """A green commit with fragments after the newest tag, under this main and these tags."""
        stack = ExitStack()
        for name, value in (
            ("newest_green_commit", Release.SHA),
            ("release_pr_open", False),
            ("release_tags", list(tags)),
            ("package_version", main_version),
            ("git", Release.SHA),
            ("fragments_at", ["fix.yaml"]),
            ("utc_today", Release.TODAY),
            ("summary", None),
        ):
            stack.enter_context(mock.patch.object(release, name, return_value=value))
        return stack

    def test_opens_the_next_batch_once_main_carries_no_untagged_batch(self) -> None:
        for main_version, tags, opened in Release.TRAINS:
            with (
                self.subTest(main_version=main_version, tags=tags),
                self.patches(main_version, tags),
                mock.patch.object(release, "open_batch_pr") as open_batch_pr,
            ):
                train(dry_run=False)
                expected = [mock.call(version, Release.SHA) for version in opened]
                self.assertEqual(open_batch_pr.call_args_list, expected)

    def test_fails_without_a_batch_while_main_holds_an_untagged_one(self) -> None:
        with (
            self.patches(Release.UNTAGGED_MAIN, Release.TAGS_BEFORE_IT),
            mock.patch.object(release, "open_batch_pr") as open_batch_pr,
            self.assertRaises(SystemExit),
        ):
            train(dry_run=False)
        open_batch_pr.assert_not_called()


if __name__ == "__main__":
    unittest.main()
