// Seed database mock accounts for testing the Agentforce Billing Dispute POC
System.debug('🌱 Starting Anonymous Apex Database Seeding...');

// Create Mock Account representing disputed case
List<Account> existing = [SELECT Id FROM Account WHERE Name = 'Acme Corp' LIMIT 1];
if (existing.isEmpty()) {
    Account acc = new Account(
        Name = 'Acme Corp',
        Description = 'Enterprise tier customer with active API quota dispute context.'
    );
    insert acc;
    System.debug('✅ Created Acme Corp Mock Account: ' + acc.Id);
} else {
    System.debug('ℹ️ Acme Corp already exists in Database: ' + existing[0].Id);
}

System.debug('🌱 Seeding process complete.');
