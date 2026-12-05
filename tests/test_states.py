"""State machine: only allowed transitions; NEEDS_HUMAN reachable from any active state."""
from app.agent.states import State, allowed


def test_happy_path_is_allowed():
    path = ["RECEIVED", "CLASSIFIED", "CHECKING_DOCS", "EXTRACTING", "VALIDATED", "DRAFTED",
            "WAITING_VALIDATION", "APPROVED", "SENT", "DONE"]
    for a, b in zip(path, path[1:]):
        assert allowed(State(a), State(b)), (a, b)


def test_cannot_skip_approval():
    assert not allowed(State.DRAFTED, State.SENT)
    assert not allowed(State.WAITING_VALIDATION, State.SENT)


def test_needs_human_from_any_active_state():
    for s in State:
        if s is not State.DONE:
            assert allowed(s, State.NEEDS_HUMAN)
    assert not allowed(State.DONE, State.NEEDS_HUMAN)
