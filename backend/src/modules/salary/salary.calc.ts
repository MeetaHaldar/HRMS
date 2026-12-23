/** Pure salary arithmetic, shared by template previews and payslip generation. */

export interface ComponentLike {
  _id: unknown;
  kind: "EARNING" | "DEDUCTION" | "BENEFIT" | "REIMBURSEMENT";
  name: string;
  nameInPayslip?: string | null;
  calculationType: "FIXED" | "PERCENT_OF_CTC" | "PERCENT_OF_BASIC";
  value: number;
  isBasic?: boolean | null;
}

export interface Line {
  componentId: unknown;
  name: string;
  amount: number;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Monthly breakdown of a template. Earnings are computed from the CTC; if the
 * earnings do not add up to the monthly CTC, the remainder is shown as a
 * "Special allowance" so gross earnings always equal monthly CTC.
 */
export function breakdown(annualCtc: number, components: ComponentLike[]) {
  const monthlyCtc = round2(annualCtc / 12);
  const basicComp = components.find((c) => c.kind === "EARNING" && c.isBasic);
  const amountOf = (c: ComponentLike, basic: number) => {
    if (c.calculationType === "FIXED") return round2(c.value);
    if (c.calculationType === "PERCENT_OF_CTC") return round2((monthlyCtc * c.value) / 100);
    return round2((basic * c.value) / 100);
  };
  const basic = basicComp ? amountOf(basicComp, 0) : 0;
  const line = (c: ComponentLike): Line => ({ componentId: c._id, name: c.nameInPayslip || c.name, amount: amountOf(c, basic) });

  const earnings = components.filter((c) => c.kind === "EARNING").map(line);
  const deductions = components.filter((c) => c.kind === "DEDUCTION").map(line);
  const benefits = components.filter((c) => c.kind === "BENEFIT").map(line);
  const reimbursements = components.filter((c) => c.kind === "REIMBURSEMENT").map(line);

  const sum = (ls: Line[]) => round2(ls.reduce((a, l) => a + l.amount, 0));
  const remainder = round2(monthlyCtc - sum(earnings) - sum(benefits));
  if (remainder > 0) earnings.push({ componentId: null, name: "Special allowance", amount: remainder });
  const grossEarnings = sum(earnings);
  const totalDeductions = sum(deductions);
  const totalReimbursements = sum(reimbursements);
  return {
    monthlyCtc,
    earnings,
    deductions,
    benefits,
    reimbursements,
    grossEarnings,
    totalDeductions,
    totalBenefits: sum(benefits),
    totalReimbursements,
    // Over-allocation (earnings + benefits > CTC) is reported so HR can fix the template.
    overAllocatedBy: remainder < 0 ? -remainder : 0,
    netPay: round2(grossEarnings - totalDeductions + totalReimbursements),
  };
}
