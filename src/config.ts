export const brand = "Indhu Sengunther Samudhaya Sangam";
export const orgs = {
  iss: ["Sangam Trust", "சங்க அறக்கட்டளை"],
  pap: ["Papanasam Mandapam", "பாபநாசம் மண்டபம்"],
};
export type Org = keyof typeof orgs;
export function adminOrg(path: string) {
  return /^\/admin\/(iss|pap)\/dashboard\/?$/.exec(path)?.[1] as
    Org | undefined;
}
export function externalLink(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    return;
  }
}
// Local application links are permitted only in development, never for public content.
export function hallLink(value: string | undefined, development: boolean) {
  const https = externalLink(value);
  if (https || !development || !value) return https;
  try {
    const url = new URL(value);
    if (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    return;
  }
}
export const sections = [
  [
    "education",
    "Education",
    "கல்வி",
    "Scholarships and educational assistance for students.",
    "மாணவர்களுக்கான உதவித்தொகை மற்றும் கல்வி உதவி.",
  ],
  [
    "welfare",
    "Community welfare",
    "சமூக நலன்",
    "Support for families through community welfare programmes.",
    "சமூக நலத் திட்டங்கள் மூலம் குடும்பங்களுக்கு ஆதரவு.",
  ],
  [
    "events",
    "Events & culture",
    "நிகழ்வுகளும் பண்பாடும்",
    "Celebrations and gatherings that bring generations together.",
    "தலைமுறைகளை இணைக்கும் விழாக்களும் சந்திப்புகளும்.",
  ],
  [
    "mandapams",
    "Mandapams",
    "மண்டபங்கள்",
    "Spaces for weddings, family occasions and community events.",
    "திருமணம், குடும்ப விழா மற்றும் சமூக நிகழ்வுகளுக்கான இடங்கள்.",
  ],
];
