const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://127.0.0.1:27017/pcms';

async function run() {
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;

  const apt = await db.collection('appointments').findOne({ appointmentType: 'MEDICAL' });
  const mr = await db.collection('medicalrecords').findOne({ appointmentId: apt._id.toString() });
  const med = await db.collection('medications').findOne({ code: 'MED-PARA-150' });
  const doc = await db.collection('users').findOne({ email: 'doctor@example.invalid' });

  // Add prescription
  const prId = new mongoose.Types.ObjectId();
  await db.collection('prescriptions').insertOne({
    _id: prId,
    petId: apt.petId,
    doctorId: doc._id,
    doctorName: doc.fullName,
    medicalRecordId: mr._id,
    appointmentId: apt._id,
    medications: [{
      medicationId: med._id,
      medicationName: med.name,
      dosageAmount: 250,
      dosageUnit: 'mg',
      frequency: 'BID',
      durationDays: 7,
      instructions: 'Uống sau ăn',
      cdssStatus: 'SAFE',
      quantity: 23.33,
      unitPrice: med.sellingPrice,
      totalPrice: med.sellingPrice * 23.33
    }],
    status: 'DRAFT',
    createdAt: new Date(),
    updatedAt: new Date()
  });

  // Update appointment
  await db.collection('appointments').updateOne(
    { _id: apt._id },
    { $push: { prescriptionIds: prId } }
  );

  console.log('--- Đã tạo Đơn thuốc mới Paracetamol (Dạng ml) ---');
  console.log('ID Đơn thuốc:', prId.toString());

  console.log('\nBạn có thể gọi API: POST /api/v1/payments/invoices');
  console.log('Payload:');
  console.log(JSON.stringify({
    referenceId: apt._id.toString(),
    serviceType: 'MEDICAL',
    payload: {
      examinationFee: 150000
    }
  }, null, 2));

  process.exit(0);
}

run();
