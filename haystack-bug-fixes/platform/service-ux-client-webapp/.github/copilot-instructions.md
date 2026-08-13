Please study the instructions and patterns found in the `service-ux-client-webapp/.github` folder and follow best practices with a focus on simplicity and maintainability. Make sure nothing is duplicated by centralizing as much logic/code as practical. Break up large JSX components to ensure they are no longer than roughly 150 lines. At the end always execute `npm run precommit` to type check, lint, format, and run tests.

Use @/service-design-system components whenever possible. See https://storybook.eng.ailevate.com/ for reference.

Unless absolutely necessary, do NOT use the 'any' type or casting loosely via 'as' or use strings when you can use a more restricted type.

For translations, use the typed `t` function when possible, and only edit translation.json file instead of the generated typescript files -- after editing translation.json, run `npm run build:translations` to generate the typescript files so that the type-safe translation can be used in the code.

Favor placing state management and any other logic in stores (avoid useState or useContext when possible, relying instead on mobx stores) - each component can reference the store directly by being an observable, so it shouldn't need many props (if any). The stores should also contain the methods to access the REST client(s) that access data, rather than using tanstack query or other data fetching libraries directly in the components.

Prefer the return-first pattern (early returns) over if/else blocks to reduce nesting and improve code readability. Use guard clauses to handle edge cases and error conditions early in the function, returning immediately when conditions are not met.

When working on tests, always assess each tests's usefulness and don't be afraid to delete tests that don't add value or are redundant, such as testing null or undefined when those are not possible due to the type, etc.
