# Debts

The one found by P5's QA is tracker row B937.

- Completion (P13 QA; same on base `6fa15ba6c0`): where `confined fn(Int) -> Int` is expected
  (`fn give(f: confined fn(Int) -> Int): 1`, `give(f: ‸)`), no function is ranked as fitting,
  though the checker accepts `give(f: plain)`.
