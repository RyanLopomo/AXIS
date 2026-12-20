export type DemoVideo = {
  src: string;
  type?: string;
  captions?: { src: string; language: string; label: string; default?: boolean }[];
};

// Photographs from version 7 of the owner's approved Sites prototype.
export const astockOffice = {
  day: "/Astock/office/office-photo-day.webp",
  night: "/Astock/office/office-photo-night.webp",
};

// Set only after receiving the official video and its captions.
export const astockDemoVideo: DemoVideo | undefined = undefined;
