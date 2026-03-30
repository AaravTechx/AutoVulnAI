export async function predictSeverity(vulnerability: any) {
  console.log(`Predicting severity for ${vulnerability.name}...`);
  return "Medium";
}
