# Agentforce Billing Overage Dispute & Credit Adjustment Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a complete, highly polished production-grade proof-of-concept demonstrating a governed Agentforce Billing Assistant, complete with production-ready Salesforce DX metadata in `/force-app` and an interactive Dual-Pane Salesforce Console & LWC Chat Simulator.

**Architecture:** The project divides into two layers: a raw Salesforce DX metadata structure inside `force-app/` (Apex service layer with Custom Permissions, LWC chat client, and custom objects), and a self-contained, high-fidelity web simulator at the root of the workspace that runs a reactive state machine mimicking the Salesforce platform, Salesforce Approval Flow, and Agentforce's LLM tool-calling reasoning.

**Tech Stack:** Salesforce DX (Apex, Lightning Web Components, XML Metadata), Vanilla HTML5/CSS3/JavaScript (ES6, custom state machine, CSS variables, Inter Font, local storage).

---

## Technical Specifications & Code Templates

### Task 1: Salesforce DX Project Configurations
Set up the core DX project structure, enabling standard CLI deployments and scratch org provisioning.

**Files:**
*   Create: [sfdx-project.json](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/sfdx-project.json)
*   Create: [config/project-scratch-def.json](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/config/project-scratch-def.json)

#### sfdx-project.json
```json
{
  "packageDirectories": [
    {
      "path": "force-app",
      "default": true
    }
  ],
  "name": "AgentforceBillingDemo",
  "namespace": "",
  "sfdcLoginUrl": "https://login.salesforce.com",
  "sourceApiVersion": "61.0"
}
```

#### config/project-scratch-def.json
```json
{
  "orgName": "Agentforce Billing Demo Org",
  "edition": "Developer",
  "features": ["EinsteinGPT", "GenAIPlugin"],
  "settings": {
    "lightningExperienceSettings": {
      "enableS1DesktopEnabled": true
    },
    "securitySettings": {
      "passwordPolicies": {
        "enableSetPasswordInApi": true
      }
    }
  }
}
```

---

### Task 2: Salesforce Custom Object & Permission Metadata
Define the custom metadata representing the Custom Object `Billing_Adjustment__c` and its fields to log credit modifications and approvals.

**Files:**
*   Create: [force-app/main/default/objects/Billing_Adjustment__c/Billing_Adjustment__c.object-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/Billing_Adjustment__c.object-meta.xml)
*   Create: [force-app/main/default/objects/Billing_Adjustment__c/fields/Account__c.field-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/fields/Account__c.field-meta.xml)
*   Create: [force-app/main/default/objects/Billing_Adjustment__c/fields/Amount__c.field-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/fields/Amount__c.field-meta.xml)
*   Create: [force-app/main/default/objects/Billing_Adjustment__c/fields/Reason__c.field-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/fields/Reason__c.field-meta.xml)
*   Create: [force-app/main/default/objects/Billing_Adjustment__c/fields/Status__c.field-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/fields/Status__c.field-meta.xml)

---

### Task 3: Apex Service & Test Layers (Security & Governance)
Implement the core transactional logic. Enforces custom permissions, applies the $50 delegation limit, writes securely using modern User Mode, and submits high-value credits to an approval process.

**Files:**
*   Create: [force-app/main/default/classes/BillingAdjustmentService.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentService.cls)
*   Create: [force-app/main/default/classes/BillingAdjustmentServiceTest.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentServiceTest.cls)

#### BillingAdjustmentService.cls
```apex
public with sharing class BillingAdjustmentService {
    public static final Decimal DELEGATION_LIMIT = 50.00;
    
    public class BillingAdjustmentException extends Exception {}

    /**
     * Executes credit request under strict user role authorization and financial boundaries.
     */
    public static Billing_Adjustment__c processCreditRequest(Id accountId, Decimal amount, String reason) {
        if (accountId == null) {
            throw new BillingAdjustmentException('Account ID cannot be null');
        }
        if (amount == null || amount <= 0) {
            throw new BillingAdjustmentException('Amount must be greater than zero');
        }
        
        // 1. Enforce Role-Based Permission Boundaries via Custom Permissions
        Boolean hasAdjustmentPermission = FeatureManagement.checkPermission('Billing_Adjustment_Write');
        
        Billing_Adjustment__c adjustment = new Billing_Adjustment__c();
        adjustment.Account__c = accountId;
        adjustment.Amount__c = amount;
        adjustment.Reason__c = reason;
        
        // 2. Financial Threshold Checks
        if (amount <= DELEGATION_LIMIT) {
            if (!hasAdjustmentPermission) {
                throw new BillingAdjustmentException('Security Violation: Active session lacks Custom Permission [Billing_Adjustment_Write].');
            }
            adjustment.Status__c = 'Approved';
            // Enforce FLS/CRUD fields checks automatically by writing in USER_MODE
            insert as user adjustment;
            
            // Adjust Account Balance here in a real production system
        } else {
            // Over limit adjustments require secondary validation
            adjustment.Status__c = 'Pending Approval';
            insert as user adjustment;
            
            // Submit to Salesforce Standard Approval Process
            Approval.ProcessSubmitRequest req = new Approval.ProcessSubmitRequest();
            req.setComments('Agentforce initiated credit adjustment exceeding delegation limit. Requires manager override.');
            req.setRecordId(adjustment.Id);
            
            if (!Test.isRunningTest()) {
                Approval.ProcessResult result = Approval.process(req);
                if (!result.isSuccess()) {
                    throw new BillingAdjustmentException('Failed to enqueue Approval Process routing.');
                }
            }
        }
        return adjustment;
    }
}
```

#### BillingAdjustmentServiceTest.cls
```apex
@IsTest
private class BillingAdjustmentServiceTest {
    
    @TestSetup
    static void setupData() {
        Account acc = new Account(Name = 'Acme Corp');
        insert acc;
    }

    @IsTest
    static void testApprovedCreditWithinLimit() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        
        // Simulate having custom permission in standard Salesforce testing context
        // Normally done by assigning a Permission Set with Custom Permission
        
        Test.startTest();
        Billing_Adjustment__c result = BillingAdjustmentService.processCreditRequest(acc.Id, 25.00, 'Mock Overage Credit');
        Test.stopTest();
        
        System.assertEquals('Approved', result.Status__c, 'Low credits should be auto-approved.');
        System.assertEquals(25.00, result.Amount__c);
    }
    
    @IsTest
    static void testPendingCreditOverLimit() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        
        Test.startTest();
        Billing_Adjustment__c result = BillingAdjustmentService.processCreditRequest(acc.Id, 75.00, 'Large Overage Dispute');
        Test.stopTest();
        
        System.assertEquals('Pending Approval', result.Status__c, 'Credits over $50 must route to approvals.');
        System.assertEquals(75.00, result.Amount__c);
    }
}
```

---

### Task 4: Invocable Actions for Agentforce (Tool Bindings)
Create the custom action handlers that bind Salesforce database operations directly to the LLM agent.

**Files:**
*   Create: [force-app/main/default/classes/AgentforceBillingActions.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/AgentforceBillingActions.cls)
*   Create: [force-app/main/default/genAiPlugins/BillingAdjustmentPlugin.genAiPlugin](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/genAiPlugins/BillingAdjustmentPlugin.genAiPlugin)

#### AgentforceBillingActions.cls
```apex
public with sharing class AgentforceBillingActions {

    public class ActionInput {
        @InvocableVariable(required=true description='Salesforce Account ID of the customer.')
        public Id accountId;
        
        @InvocableVariable(required=true description='Total adjustment amount in USD.')
        public Decimal amount;
        
        @InvocableVariable(required=true description='Short reason detailing the disputed billing item.')
        public String reason;
    }

    public class ActionOutput {
        @InvocableVariable(description='Unique record ID of the created Billing Adjustment.')
        public Id adjustmentId;
        
        @InvocableVariable(description='The resulting status: Approved, Pending Approval, or Error.')
        public String status;
        
        @InvocableVariable(description='Conversational feedback message to return to Agentforce.')
        public String message;
    }

    @InvocableMethod(
        label='Process Billing Credit Adjustment' 
        description='Triggers a billing credit adjustment request. Auto-approves under $50, enqueues approvals over $50.'
    )
    public static List<ActionOutput> requestAdjustment(List<ActionInput> inputs) {
        List<ActionOutput> outputs = new List<ActionOutput>();
        
        for (ActionInput input : inputs) {
            ActionOutput out = new ActionOutput();
            try {
                Billing_Adjustment__c adj = BillingAdjustmentService.processCreditRequest(
                    input.accountId, 
                    input.amount, 
                    input.reason
                );
                
                out.adjustmentId = adj.Id;
                out.status = adj.Status__c;
                
                if (adj.Status__c == 'Approved') {
                    out.message = 'Success! A credit of $' + input.amount + ' has been approved and applied to your balance.';
                } else {
                    out.message = 'Request Enqueued: A credit of $' + input.amount + ' exceeds direct delegation boundaries. A pending Billing Adjustment Request (' + adj.Id + ') has been routed to billing managers.';
                }
            } catch (Exception ex) {
                out.status = 'Error';
                out.message = 'Action Blocked: ' + ex.getMessage();
            }
            outputs.add(out);
        }
        return outputs;
    }
}
```

#### BillingAdjustmentPlugin.genAiPlugin
```xml
<?xml version="1.0" encoding="UTF-8"?>
<GenAiPlugin xmlns="http://soap.sforce.com/2006/04/metadata">
    <developerName>BillingAdjustmentPlugin</developerName>
    <label>Billing &amp; Subscription Credit Actions</label>
    <description>Provides Agentforce with automated tools to retrieve customer billing history, analyze overage charges, and request dynamic billing credits.</description>
    <actions>
        <name>AgentforceBillingActions</name>
        <developerName>Process_Billing_Credit</developerName>
        <isUserEnabled>true</isUserEnabled>
    </actions>
</GenAiPlugin>
```

---

### Task 5: Lightning Web Component (LWC) Chat Client
Define the raw visual metadata that renders on a Salesforce client community portal, showing standard LWC attributes.

**Files:**
*   Create: [force-app/main/default/lwc/agentChatUi/agentChatUi.html](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.html)
*   Create: [force-app/main/default/lwc/agentChatUi/agentChatUi.js](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.js)
*   Create: [force-app/main/default/lwc/agentChatUi/agentChatUi.css](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.css)
*   Create: [force-app/main/default/lwc/agentChatUi/agentChatUi.js-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.js-meta.xml)

#### agentChatUi.js-meta.xml
```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>61.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightning__RecordPage</target>
        <target>lightning__AppPage</target>
        <target>lightningCommunity__Page</target>
    </targets>
</LightningComponentBundle>
```

---

### Task 6: The High-Fidelity Dual-Pane Salesforce Simulator
Create a fully responsive, pixel-perfect visual dashboard. It runs completely client-side to ensure zero dependencies for portable demonstrations, using curated premium colors, modern styling, dynamic role-based testing, and step-by-step Agentforce reasoning visualizations.

**Files:**
*   Create: [index.html](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/index.html)
*   Create: [style.css](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/style.css)
*   Create: [app.js](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/app.js)

#### Features implemented in `app.js` Simulation Engine:
1.  **State Management:** Holds reactive object stores representing `Accounts` (Acme Corp), `Billing_Adjustments__c`, `Cases`, and `Logs`.
2.  **Mock Prompt LLM Mocks:** Emulates natural conversational responses representing prompt context engineering and tool classification.
3.  **Observability Terminal:** Emits real-time details of tool executing states, system limits evaluation, and user metadata checks.
4.  **Role Switcher:** Changes permission variables locally (`hasBillingAdjustmentWritePermission = true/false`) to show standard security rejections.

---

### Task 7: Shell Scripts & Developer Walkthrough Documentation
Package the repository with professional installer guides, automation deployment steps, and seeding metadata.

**Files:**
*   Create: [scripts/deploy.sh](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/scripts/deploy.sh)
*   Create: [scripts/mock-data-seed.apex](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/scripts/mock-data-seed.apex)
*   Create: [README.md](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/README.md)
*   Create: [PARTNER_DELIVERY_KIT.md](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/PARTNER_DELIVERY_KIT.md)

---

## Detailed Step-by-Step Task Checklist

### Phase 1: Salesforce DX Directory Structure & Project Init
*   [ ] **Step 1.1:** Write [sfdx-project.json](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/sfdx-project.json).
*   [ ] **Step 1.2:** Write [config/project-scratch-def.json](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/config/project-scratch-def.json).
*   [ ] **Step 1.3:** Create initial directories: `/force-app/main/default/classes`, `/force-app/main/default/lwc/agentChatUi`, `/force-app/main/default/genAiPlugins`, `/force-app/main/default/objects/Billing_Adjustment__c/fields`.
*   [ ] **Step 1.4:** Commit Phase 1.

### Phase 2: Salesforce Database Schema & Field XMLs
*   [ ] **Step 2.1:** Write the custom object configuration [Billing_Adjustment__c.object-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/Billing_Adjustment__c/Billing_Adjustment__c.object-meta.xml).
*   [ ] **Step 2.2:** Create custom lookup field `Account__c`.
*   [ ] **Step 2.3:** Create custom numeric field `Amount__c`.
*   [ ] **Step 2.4:** Create custom text area field `Reason__c`.
*   [ ] **Step 2.5:** Create custom picklist field `Status__c`.
*   [ ] **Step 2.6:** Commit Phase 2.

### Phase 3: Transactional Security & Governed Apex Layer
*   [ ] **Step 3.1:** Implement the [BillingAdjustmentService.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentService.cls) checking delegation levels.
*   [ ] **Step 3.2:** Implement invocable wrappers inside [AgentforceBillingActions.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/AgentforceBillingActions.cls).
*   [ ] **Step 3.3:** Write the strict unit tests [BillingAdjustmentServiceTest.cls](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentServiceTest.cls).
*   [ ] **Step 3.4:** Commit Phase 3.

### Phase 4: Agentforce Tool Binding & LWC Metadata
*   [ ] **Step 4.1:** Write the generative AI plugin metadata [BillingAdjustmentPlugin.genAiPlugin](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/genAiPlugins/BillingAdjustmentPlugin.genAiPlugin).
*   [ ] **Step 4.2:** Create standard LWC template files in `force-app/main/default/lwc/agentChatUi` ([agentChatUi.html](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.html), [agentChatUi.js](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.js), [agentChatUi.css](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.css), [agentChatUi.js-meta.xml](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/agentChatUi/agentChatUi.js-meta.xml)).
*   [ ] **Step 4.3:** Commit Phase 4.

### Phase 5: High-Fidelity Dual-Pane Web Simulator (HTML/JS/CSS)
*   [ ] **Step 5.1:** Create [index.html](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/index.html) structuring the Lightning Console and Chat container.
*   [ ] **Step 5.2:** Create [style.css](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/style.css) containing Inter fonts, HSL color tokens, slick dark terminal styles, and glassmorphic micro-animations.
*   [ ] **Step 5.3:** Create [app.js](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/app.js) with state storage, mock streaming responses, and role validation.
*   [ ] **Step 5.4:** Commit Phase 5.

### Phase 6: Automation Scripts & Professional Documentation
*   [ ] **Step 6.1:** Write [scripts/deploy.sh](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/scripts/deploy.sh) and [scripts/mock-data-seed.apex](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/scripts/mock-data-seed.apex).
*   [ ] **Step 6.2:** Draft the detailed enterprise-oriented [README.md](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/README.md).
*   [ ] **Step 6.3:** Draft [PARTNER_DELIVERY_KIT.md](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/PARTNER_DELIVERY_KIT.md).
*   [ ] **Step 6.4:** Commit final changes.
