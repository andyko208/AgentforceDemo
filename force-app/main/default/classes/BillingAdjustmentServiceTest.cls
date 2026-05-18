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
