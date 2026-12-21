// Public contact details shared by the website, social previews and structured data.
const whatsapp = "+39 375 701 7689"
const telephone = "+39 328 328 7303"
const checkinTime = "15:00"

export const PROPERTY = {
  name: "AL 22 Suite & Spa",
  url: "https://www.al22suite.com/",
  streetAddress: "Vico Gelso I n. 22",
  telephone,
  telephoneUrl: `tel:${telephone.replace(/\s/g, "")}`,
  whatsapp,
  whatsappUrl: `https://wa.me/${whatsapp.replace(/\D/g, "")}`,
  email: process.env.NEXT_PUBLIC_PRIVACY_EMAIL || "progettocale@gmail.com",
  checkinTime,
  // Midnight at the end of the arrival day. The structured data uses the start time only.
  checkinWindow: `${checkinTime} – 24:00`,
  checkoutTime: "10:00",
} as const
