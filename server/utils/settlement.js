/**
 * Equal-split settlement. All math is done in integer paise/cents
 * to avoid floating point errors.
 *
 * members:  [{ id, name }]
 * expenses: [{ amount, paidBy, splitAmong: [id, ...] }]
 */
function calculateSettlement(members, expenses) {
  const balance = {};
  const paid = {};
  const share = {};
  members.forEach((m) => {
    balance[m.id] = 0;
    paid[m.id] = 0;
    share[m.id] = 0;
  });

  let totalCents = 0;

  for (const e of expenses) {
    const cents = Math.round(e.amount * 100);
    totalCents += cents;

    const split = (e.splitAmong && e.splitAmong.length ? e.splitAmong : members.map((m) => m.id)).map(String);
    const base = Math.floor(cents / split.length);
    const remainder = cents - base * split.length;

    paid[e.paidBy] = (paid[e.paidBy] || 0) + cents;
    balance[e.paidBy] = (balance[e.paidBy] || 0) + cents;

    split.forEach((id, i) => {
      const portion = base + (i < remainder ? 1 : 0);
      share[id] = (share[id] || 0) + portion;
      balance[id] = (balance[id] || 0) - portion;
    });
  }

  // Greedy matching: biggest debtor pays biggest creditor
  const creditors = [];
  const debtors = [];
  Object.entries(balance).forEach(([id, b]) => {
    if (b > 0) creditors.push({ id, amt: b });
    else if (b < 0) debtors.push({ id, amt: -b });
  });

  const settlements = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.amt - a.amt);
    debtors.sort((a, b) => b.amt - a.amt);
    const c = creditors[0];
    const d = debtors[0];
    const pay = Math.min(c.amt, d.amt);
    settlements.push({ from: d.id, to: c.id, amount: pay / 100 });
    c.amt -= pay;
    d.amt -= pay;
    if (c.amt === 0) creditors.shift();
    if (d.amt === 0) debtors.shift();
  }

  const nameOf = Object.fromEntries(members.map((m) => [m.id, m.name]));

  return {
    total: totalCents / 100,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      paid: (paid[m.id] || 0) / 100,
      share: (share[m.id] || 0) / 100,
      balance: (balance[m.id] || 0) / 100, // + gets back, - owes
    })),
    settlements: settlements.map((s) => ({
      ...s,
      fromName: nameOf[s.from],
      toName: nameOf[s.to],
    })),
  };
}

module.exports = { calculateSettlement };
