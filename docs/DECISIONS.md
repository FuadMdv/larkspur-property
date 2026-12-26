# Decisions

**The home is an ordinary dashboard with one decision on it.** Three figures and the year of bills say how things stand. The bill to check
is the only thing that asks for an answer: the right amount and the reason stand next to the line in question, so nobody has to open the
estimate or the work log. A line can be accepted as it is, one at a time; the server then asks for a written reason. Bills that need no
reason come first.

**Closed months are stored as totals.** The current month is counted from its bills. The sample keeps older bills only where a later repair
needs them, and a chart built from those few would show a year that never happened.

**Held back does not include claims.** When another vendor or the maker owes the money, this bill is still paid in full.

**Small jobs of the house technician are in the sample.** They make the list of finished work look like a real one. They have no
vendor and no invoice, so they never enter the price history.

**Open work is a board with photos.** A manager asks two things: what is broken, and what does it wait for. The photo answers the
first and the column the second. Inside a column the nearest deadline is on top.

**Each color has one meaning.** Indigo is the product: buttons, billed money, what the check found. Green is money we did not have to pay. Red is only for late work, a broken budget or a failure, so it stands out when it appears.

**A finding shows what it is compared with.** A warranty shows the repair, the new failure and the last day; a high price stands next to the usual
one. An overrun shows nothing extra: the lines of the bill already have agreed and asked side by side.

**Status is worked out, not stored.** `statusOf` reads it from the facts (vendor, visit, estimate, start). A stored status could
disagree with them.

**The invoice check runs twice with the same function.** In the browser, so the total moves when a finding is let go, and on the
server, which decides the amount. The browser never sends money, only the names of the findings and lines that were let go.

**Over the estimate is a net figure.** A cheaper line can make up for a more expensive one. Lines already held for warranty or as a repeat
leave that comparison first, otherwise their overrun would be counted twice.

**A repeat repair by another vendor holds no money.** The new vendor did not cause it. The finding stays visible as a hint to look
for the cause.

**The owner's limit lives in its own table.** Row level security works on rows. A vendor may read the building's address, so the limit
cannot sit in the same row.

**Vendors have a signed link, not an account.** The link names one job and one vendor and lasts 30 days. It stops working when the
job goes to someone else.

**An estimate can only change before work starts.** Anything that comes up later shows as a difference on the invoice, where a person
decides.

**The median, not the average.** One badly overpriced job would lift an average and hide the next one. An overpriced line is cut to
the median, not to the top of the range.

**A second bill is stored, not refused.** The first version refused it at the door, so nobody ever saw it. Now it stands next to the
first one and the manager decides.
