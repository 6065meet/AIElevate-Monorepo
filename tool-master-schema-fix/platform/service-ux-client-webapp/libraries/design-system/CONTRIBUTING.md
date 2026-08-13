# New Component Checklist

## Implementation

- [ ] New component implementation compliant with component structure found in this repo
- [ ] Component exported from top level index
- [ ] Storybook entry added with:
  - [ ] stories encapsulating each general use case of the component
  - [ ] tests for any non-trivial interactivity (using `StoryObj.play`)
- [ ] Documentation file added as `<component name>.mdx` following a similar structure to those already present in the repo

## Creating the PR

- [ ] commit changes and open draft PR
- [ ] make appropriate additions to the changelog (with a link to the component PR) in the "Unpublished Changes" section, on top of the file
- [ ] open PR for review when ready

## After merging

Maintainers are in charge to release new version of the library. See CODEOWNERS file for reference.

- [ ] create a new section for the incoming version in the CHANGELOG with the content of the "Unpublished Changes"
- [ ] bump to the appropriate version in the `VERSION` file - Be careful to stricly follow SEMVER principles.
- [ ] open PR for review when ready

## Update the documentation

The documentation update is a decorelate action that can be done after a new release.

- [ ] run `npm run update:docs` from the master branch - It will build and push the documentation automatically on the `docs` branch and Github pages will be automatically updated.
