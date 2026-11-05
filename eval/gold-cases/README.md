# Gold cases

One case = one input file + one expected answer, same number:

```
case-001.jpg              (or case-001.txt for a text message)
case-001.expected.json    (shape agreed in T09; based on DraftOrder from @agmd/shared)
```

Must include: spelling mistakes, abbreviations, blurry lines, 2 prompt-injection cases, 3 cases with no delivery date.

## When a line should be flagged

Set `shouldFlag` to `true` when any of these applies:

- the words fit more than one product, or no product in `catalogSe`
- the quantity cannot be read
- the unit differs from the catalog unit, or the quantity is unusually large
- a word is misspelled so badly that you have to guess the product
- a corrected number is hard to read
- photo blur makes a number or size easy to mistake

Leave it `false` for small spelling mistakes when the product is still clear.
