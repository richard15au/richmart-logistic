export interface PolicyDocument {
  source: string;
  markdown: string;
}

/** Bundled RichMart and Rich Logistics policy documents for serverless-safe RAG. */
export const policyDocuments: PolicyDocument[] = [
  {
    source: "prohibited-items.md",
    markdown: `# Rich Logistics Prohibited & Restricted Items

## Strictly Prohibited Items
To keep couriers, aircraft, and sorting hubs safe, Rich Logistics cannot transport:
- Explosives, fireworks, ammunition, or flammable liquids and gases (including aerosols and lighter fluid).
- Toxic, infectious, corrosive, or radioactive substances.
- Illegal narcotics, counterfeit goods, or weapons.
- Live animals and perishable unrefrigerated food items.

## Lithium Batteries & Electronics
Consumer electronics containing **installed lithium-ion batteries** under 100 Wh (such as phones, laptops, and wireless accessories) are permitted via domestic Standard road transport when securely packaged. Loose or damaged lithium batteries are strictly prohibited on air express and overnight services.

## Weight & Dimension Limits
Standard Rich Logistics parcels have a maximum weight of **50 kg** and maximum length of **120 cm**. Oversized freight requires a dedicated commercial booking.

## Inspection & Compliance
Rich Logistics reserves the right to screen parcels and hold or return shipments that violate carrier safety regulations.`,
  },
  {
    source: "rich-logistics-shipping.md",
    markdown: `# Rich Logistics Shipping & Delivery Policy

## Domestic Australia Delivery Speeds
Rich Logistics ships from fulfillment centers in Melbourne, Sydney, and Perth across Australia:
- **Standard Shipping:** 3–5 business days (from $8.95 AUD base + $2.20/kg).
- **Express Shipping:** 1–2 business days (from $14.95 AUD base + $3.50/kg).
- **Overnight Priority:** Next business day for metro areas when ordered before 2:00 PM AEST (from $24.95 AUD base + $5.00/kg).

## International Shipping
Rich Logistics International delivers to over 40 destinations:
- **International Standard:** 7–12 business days (from $24.95 AUD base + $8.50/kg).
- **International Express:** 3–5 business days (from $42.95 AUD base + $13.50/kg).
Overnight service is domestic-only. Customs duties and import taxes are the responsibility of the recipient.

## Parcel Tracking
Every Rich Logistics parcel is assigned a tracking number starting with \`RL-\` (for example, \`RL-10001\`). Live checkpoints and estimated delivery dates are available on the \`/track\` page or through the RichMart Assistant.

## Authority to Leave & Missed Deliveries
If no one is home and safe drop is enabled, the driver will leave the parcel in a sheltered location with photo proof. Otherwise, the parcel is held at the nearest Rich Logistics local collection point for **10 business days**.

## Lost or Delayed Parcels
If tracking has not updated for **5 consecutive business days**, contact RichMart support with your \`RL-\` tracking number to open an investigation.`,
  },
  {
    source: "richmart-returns.md",
    markdown: `# RichMart Returns & Refunds Policy

## 30-Day Return Window
RichMart accepts returns on most unused items within **30 calendar days** of delivery. Items must be in their original packaging with tags attached and proof of purchase (order ID or receipt).

## Exchanges & Store Credit
Size or variant exchanges are free for domestic Australian orders via a prepaid Rich Logistics return label. Store credit is issued immediately once the return parcel is scanned at a Rich Logistics depot.

## Refunds
Approved refunds are processed back to the original payment method within **3 to 5 business days** after warehouse inspection. Original express shipping fees are non-refundable unless the item arrived damaged or incorrect.

## Damaged or Incorrect Items
If your order arrives damaged, faulty, or incomplete, contact RichMart support within **7 days** of delivery with your order ID and photo evidence. We will dispatch a replacement at no extra cost.

## Non-Returnable Items
Final-sale clearance items, opened personal-care products, and custom-engraved goods cannot be returned unless faulty under Australian Consumer Law.`,
  },
];
