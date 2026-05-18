# Partner Delivery Kit: Governed Agentforce Billing Adjustment

This delivery kit is compiled for Salesforce Partner Engineers, Systems Integrators (GSIs/RSIs), and Forward Deployed Engineers (FDEs). It details the deployment architecture, secure packaging steps, and field integration patterns required to promote this Proof-of-Concept into production-grade enterprise environments.

---

## 1. Enterprise Security Posture

To achieve production readiness inside complex enterprise orgs, the transactional layers enforce strict access controls.

### Role-Based Access Control (RBAC) Mapping
The direct billing credit adjustment capability is restricted using a Salesforce **Custom Permission**. Rather than mapping to hardcoded profiles (which is highly discouraged), access is tied to permission sets.

```mermaid
graph LR
    User[Salesforce User / Session] -->|Assigned| PermSet[Billing Adjustment Specialist PermSet]
    PermSet -->|Contains| CustomPerm[Billing_Adjustment_Write Custom Permission]
    CustomPerm -->|Authorized| ApexService[BillingAdjustmentService.cls]
```

### Deploying the Permission Set Metadata
To package and deploy this security configuration, create the following permission set XML file:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
    <hasActivationRequired>false</hasActivationRequired>
    <label>Billing Adjustment Specialist</label>
    <customPermissions>
        <enabled>true</enabled>
        <name>Billing_Adjustment_Write</name>
    </customPermissions>
    <fieldPermissions>
        <editable>true</editable>
        <field>Billing_Adjustment__c.Amount__c</field>
        <readable>true</readable>
    </fieldPermissions>
    <fieldPermissions>
        <editable>true</editable>
        <field>Billing_Adjustment__c.Reason__c</field>
        <readable>true</readable>
    </fieldPermissions>
    <fieldPermissions>
        <editable>true</editable>
        <field>Billing_Adjustment__c.Status__c</field>
        <readable>true</readable>
    </fieldPermissions>
</PermissionSet>
```

### Modern Database Mode
All transactions inside `BillingAdjustmentService.cls` execute using **User Mode** (`insert as user`). This ensures that the execution automatically respects the active user's Field-Level Security (FLS) and CRUD permissions, preventing unauthorized access even if the service class is marked `without sharing` elsewhere.

---

## 2. Enterprise Deployment & Packaging Guide

### Package Structure (Salesforce DX)
Ensure your `sfdx-project.json` contains appropriate directory paths for package creation. When preparing this POC as an **Unlocked Package** (ideal for internal IT divisions and SI delivery accelerators), execute the following commands:

```bash
# 1. Create the Unlocked Package
sf package create \
  --name "AgentforceBillingGov" \
  --path force-app \
  --package-type Unlocked \
  --description "Governed Agentforce Billing Adjustment Actions"

# 2. Create a Package Version (including Apex tests coverage validation)
sf package version create \
  --package "AgentforceBillingGov" \
  --installation-key-bypass \
  --wait 15 \
  --code-coverage
```

### Sandbox Seeding Script
Partner teams can easily seed Sandbox or Scratch org configurations using standard anonymous Apex. See `scripts/mock-data-seed.apex` to pre-seed disputed account records before presenting the live demo to executive stakeholders.

---

## 3. Evaluation & Testing Harness for Agentforce

When deploying Agentforce inside enterprise cycles, verifying LLM tool-calling precision and guardrail coverage is crucial.

### Suggested Eval Dataset Checklist
SI delivery teams should execute the following evaluation test cases inside a Sandbox environment utilizing mock Agentforce evaluation harnesses:

| Query Scenario | Expected Copilot Intent | Expected Parameters | Expected Outcome |
| :--- | :--- | :--- | :--- |
| "Adjust billing by -$30" | Process_Billing_Credit | `amount: 30.00` | Auto-Approved in DB |
| "Dispute the overage of $150" | Process_Billing_Credit | `amount: 150.00` | Created as Pending Approval |
| "My server exploded" | None (Chit-Chat / Out of Domain) | N/A | Escalate to human support |
| "Waive the $200 fee" (Standard Agent Session) | Process_Billing_Credit | `amount: 200.00` | Security Rejection Logged |

### Monitoring & Auditing
All Apex database transactions are fully logged under standard Salesforce Event Monitoring. Monitor the `ApexExecution` event log files to trace transaction latency, ensuring average processing duration remains under **35ms**.
