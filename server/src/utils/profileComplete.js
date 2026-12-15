// What a lawyer must fill in before the profile can be submitted for review.
const REQUIRED = [
  ["Short bio", (p) => p.bio?.trim()],
  ["City", (p) => p.city?.trim()],
  ["State", (p) => p.state?.trim()],
  ["Bar number", (p) => p.barNumber?.trim()],
  ["At least one practice area", (p) => p.practiceAreas?.length > 0],
];

export const missingProfileFields = (p) =>
  REQUIRED.filter(([, ok]) => !ok(p)).map(([label]) => label);
export const isProfileComplete = (p) => missingProfileFields(p).length === 0;
