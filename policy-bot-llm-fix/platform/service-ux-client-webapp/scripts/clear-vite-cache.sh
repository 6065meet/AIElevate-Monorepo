#!/bin/bash

# Clear Vite cache script
# This script clears all Vite-related cache files to resolve optimization issues

echo "🧹 Clearing Vite cache..."

# Remove Vite dependency optimization cache
if [ -d "node_modules/.vite" ]; then
    rm -rf node_modules/.vite
    echo "✅ Removed node_modules/.vite"
fi

# Remove Vite build cache if it exists
if [ -d "dist" ]; then
    rm -rf dist
    echo "✅ Removed dist directory"
fi

# Clear npm cache (optional, but can help)
npm cache clean --force
echo "✅ Cleared npm cache"

echo "🎉 Vite cache cleared! You can now run 'npm run dev' again."