import unittest


class PullRequestProbe(unittest.TestCase):
    def test_pr_reports_a_failed_test(self):
        self.fail('Intentional failure for the EVMS pull request verification')
