# Type-Safe Image Paths

Auto-generated TypeScript types for image paths. Prevents broken images with compile-time validation and IDE autocomplete.

## Quick Start

```typescript
import type { PayerImagePath } from '@/src/images'

// ✅ Valid - Autocomplete + validation
const logo: PayerImagePath = '/images/payers/Aetna.png'

// ❌ Invalid - Compile error
const broken: PayerImagePath = '/images/payers/DoesNotExist.png'
```

## Usage Patterns

### Component Props (Most Common)
```typescript
interface Props {
  logo: PayerImagePath  // Type-safe prop
}

<PayerLogo logo="/images/payers/Aetna.png" />  // ✅ Validated
```

### Runtime Validation (Dynamic Data)
```typescript
import { isPayerImagePath } from '@/src/images'

if (isPayerImagePath(dynamicPath)) {
  return <img src={dynamicPath} />  // TypeScript knows it's safe
}
```

### List All Images
```typescript
import { payersImagePaths } from '@/src/images'

payersImagePaths  // Array of all 60 payer image paths
```

## Commands

```bash
npm run dev           # Auto-regenerates types when images change
npm run build:images  # Manual regeneration
```

## How It Works

1. **Scans** `public/images/payers/` for image files (.png, .jpg, .svg, etc.)
2. **Generates** TypeScript literal types in `src/images/`
3. **Watches** for changes during development and auto-regenerates

## Files

- **`payers.ts`** - PayerImagePath type + utilities (auto-generated, don't edit)
- **`index.ts`** - Combined exports (auto-generated, don't edit)  
- **`examples.tsx`** - Real-world usage patterns (copy into your code)

## Adding More Image Directories

Edit `scripts/generateImageMap.ts`:

```typescript
const IMAGE_DIRECTORIES = [
  { name: 'payers', publicPath: 'images/payers', outputTypeName: 'PayerImagePath' },
  { name: 'icons', publicPath: 'images/icons', outputTypeName: 'IconImagePath' }
]
```

Then run `npm run build:images`

## Benefits

✅ Compile-time validation - catch broken images before runtime  
✅ IDE autocomplete - see all available images  
✅ Refactoring safety - rename/move images = TypeScript errors  
✅ Zero runtime cost - types removed during build  
✅ Self-documenting - types show what exists

See `examples.tsx` for copy-paste patterns.
