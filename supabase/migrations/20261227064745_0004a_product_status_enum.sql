/*
# Product review status (part 1 of onboarding + analytics)

- `product_status` enum: adds 'under_review' so the owner can mark products
  being reviewed. Existing statuses and rows unchanged.
*/

alter type product_status add value if not exists 'under_review';