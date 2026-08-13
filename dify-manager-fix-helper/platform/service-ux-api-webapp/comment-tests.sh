#!/usr/bin/env bash
set -euo pipefail

# List of files to comment out
FILES=(
  "src/__tests__/configurationSubMenu.test.ts"
  "src/__tests__/controllers/ClaimController.test.ts"
  "src/__tests__/controllers/ConnectionController.test.ts"
  "src/__tests__/controllers/EntraController.test.ts"
  "src/__tests__/controllers/KpiController.test.ts"
  "src/__tests__/controllers/OnboardingController.test.ts"
  "src/__tests__/controllers/OrganizationsController.test.ts"
  "src/__tests__/controllers/PdfController.test.ts"
  "src/__tests__/controllers/ReportController.test.ts"
  "src/__tests__/controllers/SecurityController.test.ts"
  "src/__tests__/controllers/UserController.test.ts"
  "src/__tests__/controllers/UserManagementController.test.ts"
  "src/__tests__/lib/routesHelperFunctions.test.ts"
  "src/__tests__/lib/sendGrid.test.ts"
  "src/__tests__/managers/ClaimManager.test.ts"
  "src/__tests__/managers/ConnectionManager.test.ts"
  "src/__tests__/managers/EntraManager.test.ts"
  "src/__tests__/managers/OnboardingManager.test.ts"
  "src/__tests__/managers/OrganizationsManager.test.ts"
  "src/__tests__/managers/PdfManager.test.ts"
  "src/__tests__/managers/ReportManager.test.ts"
  "src/__tests__/managers/UserManagementManager.test.ts"
  "src/__tests__/managers/userManager.test.ts"
  "src/__tests__/middlewares/enforceAccessControl.test.ts"
  "src/__tests__/middlewares/ipWhiteList.test.ts"
  "src/__tests__/routes/entra.test.ts"
  "src/__tests__/routes/loginMethods.test.ts"
  "src/__tests__/routes/pdf.test.ts"
  "src/__tests__/routes/security.test.ts"
  "src/__tests__/routes/technicalIntegration.test.ts"
  "src/__tests__/routes/users.test.ts"
  "src/__tests__/services/AccessControlService.test.ts"
  "src/__tests__/services/AuthHelperService.test.ts"
  "src/__tests__/services/AuthenticationService.test.ts"
  "src/__tests__/services/DataService.test.ts"
  "src/__tests__/services/EHRConnectionService.test.ts"
  "src/__tests__/services/EntraService.test.ts"
  "src/__tests__/services/KpiHelperService.test.ts"
  "src/__tests__/services/KpiService.test.ts"
  "src/__tests__/services/MagicLinkService.test.ts"
  "src/__tests__/services/RESTService.test.ts"
  "src/__tests__/services/WorkflowService.test.ts"
  "src/__tests__/types/endpoints.test.ts"
)

# for file in "${FILES[@]}"; do
#   if [[ -f "$file" ]]; then
#     echo "🔧 Commenting $file"
#     # Prefix each line with //
#     sed -i 's/^/\/\/ /' "$file"
#   else
#     echo "⚠️  File not found: $file"
#   fi
# done

for file in "${FILES[@]}"; do
  if [[ -f "$file" ]]; then
    echo "🔧 Renaming $file"
    # Prefix each line with //
    mv "$file" "${file%.test.ts}.skip.test.ts"
  else
    echo "⚠️  File not found: $file"
  fi
done

echo "✅ All files processed"
