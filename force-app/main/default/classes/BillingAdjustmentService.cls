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
