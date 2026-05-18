#!/bin/bash
# ==========================================================================
# Agentforce Billing Demo - Scratch Org Provisioning & Deployment Automation
# ==========================================================================

echo "🚀 Starting Salesforce DX Scratch Org Provisioning..."

# 1. Create scratch org
echo "📦 Creating Scratch Org 'agentforce-billing-org'..."
sf org create scratch -f config/project-scratch-def.json -a agentforce-billing-org -d -y 30

# 2. Push metadata source
echo "📤 Deploying local source metadata to Org..."
sf project deploy start

# 3. Seed database mock accounts
echo "🌱 Seeding mock billing account data..."
sf apex run -f scripts/mock-data-seed.apex

# 4. Open Scratch Org
echo "✨ Scratch Org ready! Launching Lightning Console..."
sf org open

echo "✅ Deployment workflow completed successfully!"
