import os
import unittest


class GuardedMergeProbe(unittest.TestCase):
    def test_intentional_failure_on_the_validation_pr(self):
        self.assertNotEqual(os.environ.get('GITHUB_HEAD_REF'), 'codex/evms-guarded-merge',
                            'Intentional failure to verify the EVMS merge guard')
