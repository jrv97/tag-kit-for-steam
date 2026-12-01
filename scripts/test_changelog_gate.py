"""Unit tests for changelog_gate.py (run by `mise run release:test`)."""

import unittest
from unittest import mock

import changelog_gate
from changelog_gate import ships
from testdata import ChangelogGate


class ShipsTest(unittest.TestCase):
    def test_src_and_runtime_dependencies_ship_while_dev_dependencies_do_not(self) -> None:
        for changed, head, shipped in ChangelogGate.SHIPS:
            packages = {ChangelogGate.MERGE_BASE: ChangelogGate.OLD, ChangelogGate.HEAD: head}
            with (
                self.subTest(changed=changed, head=head),
                mock.patch.object(changelog_gate, "package_json", packages.__getitem__),
            ):
                result = ships(list(changed), ChangelogGate.MERGE_BASE, ChangelogGate.HEAD)
                self.assertEqual(result, shipped)


if __name__ == "__main__":
    unittest.main()
