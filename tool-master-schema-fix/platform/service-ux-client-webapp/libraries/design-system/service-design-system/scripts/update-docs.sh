#!/bin/bash

#############
# This script is building the documentation and push it to the `docs` branch.
#
# Usage:
# npm run update:docs
#############

# check if the repo is dirty
if [[ -n $(git status --porcelain) ]]; then
  echo "The repository is dirty - Please commit your changes before pushing the documentation."
  exit 1
fi

# make `docs` branch as the current branch
CURRENT_BRANCH=$(git branch --show-current)
git checkout docs
git reset --hard "$CURRENT_BRANCH"
git clean -fd

# build docs (for GitHub pages)
npm run build:storybook:gh

# commit and push the docs
CURRENT_HASH=$(git rev-parse HEAD)
git add .
git add ../docs -f
git commit -m "Update docs from ""$CURRENT_HASH"""
git push -f origin docs

# go back on the previous branch and clean
git checkout "$CURRENT_BRANCH"
git clean -fd
