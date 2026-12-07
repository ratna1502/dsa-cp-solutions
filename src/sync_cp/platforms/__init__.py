"""Platform syncer registry."""

from sync_cp.platforms.atcoder import AtCoderSyncer
from sync_cp.platforms.base import BasePlatformSyncer
from sync_cp.platforms.codechef import CodeChefSyncer
from sync_cp.platforms.codeforces import CodeforcesSyncer
from sync_cp.platforms.geeksforgeeks import GeeksforGeeksSyncer
from sync_cp.platforms.leetcode import LeetCodeSyncer

SYNCER_REGISTRY: dict[str, type[BasePlatformSyncer]] = {
    "leetcode": LeetCodeSyncer,
    "codeforces": CodeforcesSyncer,
    "atcoder": AtCoderSyncer,
    "codechef": CodeChefSyncer,
    "geeksforgeeks": GeeksforGeeksSyncer,
}

__all__ = [
    "BasePlatformSyncer",
    "LeetCodeSyncer",
    "CodeforcesSyncer",
    "AtCoderSyncer",
    "CodeChefSyncer",
    "GeeksforGeeksSyncer",
    "SYNCER_REGISTRY",
]
