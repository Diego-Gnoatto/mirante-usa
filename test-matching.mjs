import { computeUniversityMatches, convertBrazilGpaToUs } from './src/lib/matching';
import { STATIC_INSTITUTIONS } from './src/lib/static-search';

const candidates = STATIC_INSTITUTIONS;
const fxRate = 5.57;

console.log('Testing matching with:');
console.log('- GPA Brazil: 8.0 -> US:', convertBrazilGpaToUs(8.0));
console.log('- English: intermediate');
console.log('- Budget BRL: 180000');

const result = computeUniversityMatches(
  {
    target_degree: 'undergrad',
    gpa_brazil: 8.0,
    english_level: 'intermediate',
    annual_budget_brl: 180000,
    preferred_unitid: null,
  },
  candidates,
  fxRate,
  15
);

console.log('\nResult mode:', result.mode);
console.log('GPA US:', result.gpaUs);
console.log('Budget USD:', result.annualBudgetUsd);
console.log('Summary:', result.summary);
console.log('\nMatches:');
result.matches.forEach((m, i) => {
  console.log(`${i+1}. ${m.inst_name} (${m.state_abbr})`);
  console.log(`   Tier: ${m.tier}, Budget: ${m.budgetFit}, English: ${m.englishFit}`);
  console.log(`   Est Net USD: ${m.estNetUsd}, Est Net BRL: ${m.estNetBrl}`);
  console.log(`   Acceptance: ${m.acceptance_rate}%, Rec GPA: ${m.recommended_gpa_us}`);
  console.log('');
});