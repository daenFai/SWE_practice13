# Room Availability Scenario Results

Executed: 2026-10-07

The scenarios were run with a fixed current time of `540` minutes (09:00) so the results are repeatable. The Engineering Lab 110 sample booking is `600–660`, matching the supplied test cases.

| Test case | Request | Observed outcome | Rule code | Status |
| --- | --- | --- | --- | --- |
| Touching endpoints | Existing `600–660`; request `660–720` | Available | `AVAILABLE` | PASS |
| Overlap | Existing `600–660`; request `630–690` | Unavailable: overlaps Robotics Workshop | `OVERLAP` | PASS |
| Blocked room | Request `660–720`; room blocked | Unavailable: room is blocked | `ROOM_BLOCKED` | PASS |
| Exactly 2 hours | Request `720–840` | Available | `AVAILABLE` | PASS |
| Over 2 hours | Request `720–841` | Unavailable: longer than 120 minutes | `TOO_LONG` | PASS |
| Starts now | Current time `540`; request `540–570` | Unavailable: start is not later than current time | `START_IN_PAST` | PASS |

Additional observation: the room and booking data remained unchanged after all availability checks, confirming that checking is read-only.

Result: **6/6 scenarios passed.**
