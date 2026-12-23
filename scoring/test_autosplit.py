import pytest
from scoring.autosplit import AutoSplit

def test_autosplit():
    tasks = [{"task_id" : "title page", "complexity" : "Simple"}, {"task_id" : "essay", "complexity" : "Complex"}, {"task_id" : "slideshow", "complexity" : "Moderate"}]
    assert AutoSplit(tasks, ["Ana", "Ben"]) == {"essay" : "Ana", "slideshow" : "Ben", "title page" : "Ben"}

def test_no_members():
    with pytest.raises(ValueError):
        AutoSplit([], [])
