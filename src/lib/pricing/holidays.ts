/**
 * The holiday and long weekend nights that price suggestions raise. National and widely kept ones only;
 * states differ, so each business can switch any off. Add the next year's dates before this one runs out.
 */
export type Holiday = {
  id: string;
  name: string;
  /** First and last night of the stretch, YYYY-MM-DD. */
  from: string;
  to: string;
  /** How much the suggestion goes up, in percent. */
  lift: number;
};

export const HOLIDAYS: Holiday[] = [
  { id: "sankranti-2027", name: "Makar Sankranti and Pongal", from: "2027-01-14", to: "2027-01-16", lift: 15 },
  { id: "republic-day-2027", name: "Republic Day weekend", from: "2027-01-23", to: "2027-01-25", lift: 20 },
  { id: "holi-2027", name: "Holi long weekend", from: "2027-03-20", to: "2027-03-22", lift: 20 },
  { id: "good-friday-2027", name: "Good Friday weekend", from: "2027-03-26", to: "2027-03-27", lift: 15 },
  { id: "ram-navami-2027", name: "Ram Navami and Mahavir Jayanti", from: "2027-04-15", to: "2027-04-18", lift: 15 },
  { id: "bakrid-2027", name: "Bakrid weekend", from: "2027-05-15", to: "2027-05-16", lift: 10 },
  { id: "buddha-purnima-2027", name: "Buddha Purnima weekend", from: "2027-05-20", to: "2027-05-22", lift: 10 },
  { id: "independence-2027", name: "Independence Day and Raksha Bandhan", from: "2027-08-14", to: "2027-08-16", lift: 20 },
  { id: "ganesh-2027", name: "Ganesh Chaturthi weekend", from: "2027-09-03", to: "2027-09-04", lift: 15 },
  { id: "dussehra-2027", name: "Dussehra", from: "2027-10-08", to: "2027-10-09", lift: 15 },
  { id: "diwali-2027", name: "Diwali", from: "2027-10-28", to: "2027-10-30", lift: 25 },
  { id: "christmas-2027", name: "Christmas", from: "2027-12-24", to: "2027-12-25", lift: 25 },
  { id: "new-year-2028", name: "New Year", from: "2027-12-30", to: "2028-01-01", lift: 30 },
];
