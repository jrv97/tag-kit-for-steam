"""Unit tests for release.py (run by `mise run release:test`)."""

import os
import shutil
import tempfile
import unittest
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
            self.assertEqual(sorted(path.name for path in changes.glob("*+*")), [])
            self.assertTrue(changelog.startswith(Release.HEADER))
            headings = [line.split()[1] for line in changelog.splitlines() if line[:3] == "## "]
            self.assertEqual(tuple(headings), Release.NEWEST_FIRST)


class TagTest(unittest.TestCase):
    def test_tags_only_a_new_green_batch_commit_newer_than_every_tag(self) -> None:
        for version, parent, tags, green, fails, tags_it in Release.TAGS:
            versions = {Release.SHA: version, f"{Release.SHA}^1": parent}
            with (
                self.subTest(version=version, parent=parent, tags=tags, green=green),
                mock.patch.dict(os.environ, {"RELEASE_SHA": Release.SHA}),
                mock.patch.object(release, "package_version", versions.__getitem__),
                mock.patch.object(release, "release_tags", return_value=list(tags)),
                mock.patch.object(release, "ci_passed", return_value=green),
                mock.patch.object(release, "app_token", return_value="token"),
                mock.patch.object(release, "summary"),
                mock.patch.object(release, "gh") as gh,
            ):
                if fails:
                    with self.assertRaises(SystemExit):
                        tag()
                else:
                    tag()
                created = [("api", f"ref=refs/tags/{version}"), ("workflow", "--ref")]
                calls = [(call.args[0], call.args[3]) for call in gh.call_args_list]
                self.assertEqual(calls, created if tags_it else [])


class TrainTest(unittest.TestCase):
    def test_opens_the_next_batch_only_once_main_carries_a_tagged_version(self) -> None:
        for main_version, tags, opened in Release.TRAINS:
            with (
                self.subTest(main_version=main_version, tags=tags),
                mock.patch.object(release, "newest_green_commit", return_value=Release.SHA),
                mock.patch.object(release, "release_pr_open", return_value=False),
                mock.patch.object(release, "release_tags", return_value=list(tags)),
                mock.patch.object(release, "package_version", return_value=main_version),
                mock.patch.object(release, "git", return_value=Release.SHA),
                mock.patch.object(release, "fragments_at", return_value=["fix.yaml"]),
                mock.patch.object(release, "utc_today", return_value=Release.TODAY),
                mock.patch.object(release, "summary"),
                mock.patch.object(release, "open_batch_pr") as open_batch_pr,
            ):
                train(dry_run=False)
                expected = [mock.call(opened, Release.SHA)] if opened else []
                self.assertEqual(open_batch_pr.call_args_list, expected)


if __name__ == "__main__":
    unittest.main()
