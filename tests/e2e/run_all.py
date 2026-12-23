#!/usr/bin/env python3
"""Single-command runner for NOONMARK opaque-box Playwright E2E suite (Tiers 1-4).

Examples:
    python3 tests/e2e/run_all.py --check-only
    python3 tests/e2e/run_all.py
    python3 tests/e2e/run_all.py --tier 1
    python3 tests/e2e/run_all.py --require-target --screenshots-dir /path/to/out
"""

from __future__ import annotations

import argparse
import os
import pathlib
import sys
import unittest
from typing import Iterable

THIS_DIR = pathlib.Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

import conftest_helpers  # noqa: E402

TIER_MODULES = {
    1: "test_tier1_features",
    2: "test_tier2_boundaries",
    3: "test_tier3_interactions",
    4: "test_tier4_scenarios",
}


def iter_tests(suite: unittest.TestSuite) -> Iterable[unittest.TestCase]:
    """Recursively yield individual TestCase instances from a TestSuite."""
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from iter_tests(item)
        else:
            yield item


def load_tier_suite(tiers: list[int]) -> tuple[unittest.TestSuite, dict[int, int]]:
    loader = unittest.TestLoader()
    root = unittest.TestSuite()
    counts: dict[int, int] = {}
    for tier in tiers:
        mod_name = TIER_MODULES[tier]
        sub = loader.loadTestsFromName(mod_name)
        n = sum(1 for _ in iter_tests(sub))
        counts[tier] = n
        root.addTests(sub)
    return root, counts


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run NOONMARK Playwright E2E test tiers (1-4)."
    )
    parser.add_argument(
        "--tier",
        type=int,
        choices=sorted(TIER_MODULES.keys()),
        action="append",
        help="Run only the specified tier (repeatable). Defaults to all tiers 1-4.",
    )
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="Import, validate syntax/discovery, and print test counts without launching Chromium.",
    )
    parser.add_argument(
        "--screenshots-dir",
        type=str,
        default="",
        help="Directory where Tier 4 Scenario 3 saves PNG screenshots.",
    )
    parser.add_argument(
        "--require-target",
        action="store_true",
        help="Fail instead of skipping if /home/antigravity/index.html does not exist yet.",
    )
    parser.add_argument(
        "-v",
        "--verbose",
        action="store_true",
        help="Verbose unittest output.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    tiers = sorted(set(args.tier)) if args.tier else sorted(TIER_MODULES.keys())

    if args.screenshots_dir:
        out_dir = pathlib.Path(args.screenshots_dir).expanduser().resolve()
        out_dir.mkdir(parents=True, exist_ok=True)
        os.environ[conftest_helpers.SCREENSHOT_ENV_VAR] = str(out_dir)

    if args.require_target:
        os.environ[conftest_helpers.REQUIRE_TARGET_ENV_VAR] = "1"

    suite, counts = load_tier_suite(tiers)
    total = sum(counts.values())

    print("NOONMARK E2E Test Suite")
    print(f"  Target bundle : {conftest_helpers.INDEX_HTML} ({'FOUND' if conftest_helpers.target_exists() else 'MISSING'})")
    for tier in tiers:
        print(f"  Tier {tier} ({TIER_MODULES[tier]}): {counts[tier]} tests")
    print(f"  Total discovered: {total} tests")

    if args.check_only:
        print("Check-only mode complete: imports and unittest discovery succeeded.")
        return 0

    if not conftest_helpers.target_exists():
        if args.require_target:
            print(f"ERROR: {conftest_helpers.TARGET_MISSING_REASON}", file=sys.stderr)
            return 1
        print(f"SKIP: {conftest_helpers.TARGET_MISSING_REASON}")
        print("Run again with --require-target once M4 builds index.html.")
        return 0

    verbosity = 2 if args.verbose else 1
    runner = unittest.TextTestRunner(verbosity=verbosity)
    result = runner.run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
