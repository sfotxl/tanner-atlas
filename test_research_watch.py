"""Offline unit tests for research source change detection."""
import unittest
from unittest.mock import patch
from research_watch import check,signals,Skip
ENTRY={'url':'https://example.com/schedule','module':'Front Runners','labels':['Example club'],'priority':1,'status':'pending'}
A='<html><body><h1>Club running schedule and information for visitors</h1><p>We meet every Saturday at 09:00 at the park entrance.</p><p>All paces and visitors welcome to the group.</p><script>hidden data</script></body></html>'
B=A.replace('Saturday at 09:00','Sunday at 10:00')
class TestMonitor(unittest.TestCase):
 def test_baseline_changes_and_sticky(self):
  with patch('research_watch.robots_allowed',return_value=True),patch('research_watch.get',return_value=(A,'text/html')):
   first=check(ENTRY,{},'2026-12-20');self.assertEqual(first['status'],'baseline');self.assertNotIn('hidden data',str(first))
   same=check(ENTRY,first,'2026-12-27');self.assertEqual(same['status'],'unchanged')
  with patch('research_watch.robots_allowed',return_value=True),patch('research_watch.get',return_value=(B,'text/html')):
   change=check(ENTRY,same,'2027-01-03');self.assertEqual(change['status'],'changed');self.assertTrue(any('Sunday' in line for line in change['evidence']))
   sticky=check(ENTRY,change,'2027-01-10');self.assertEqual(sticky['status'],'changed')
 def test_blocked(self):
  with patch('research_watch.robots_allowed',return_value=False),patch('research_watch.get') as fetch:
   row=check(ENTRY,{},'2026-12-20');self.assertEqual(row['status'],'unavailable');fetch.assert_not_called()
 def test_nontext(self):
  with self.assertRaises(Skip):signals('not a page','application/pdf')
if __name__=='__main__':unittest.main()
