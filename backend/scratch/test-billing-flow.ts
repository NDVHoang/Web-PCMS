const BASE_URL = 'http://127.0.0.1:3001/api/v1';

async function fetchApi(path: string, method: string = 'GET', body?: any, token?: string): Promise<any> {
  const headers: any = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data;
}

async function runTest() {
  try {
    // 1. Đăng nhập
    const loginRes = await fetchApi('/auth/login', 'POST', {
      email: 'doctor@example.invalid',
      password: process.env.SEED_PASSWORD
    });
    const token = loginRes.data?.tokens?.accessToken;

    // Lấy danh sách cuộc hẹn Medical
    const aptsRes = await fetchApi('/medical-appointments', 'GET', undefined, token);
    const apt = aptsRes.data.items ? aptsRes.data.items[0] : aptsRes.data[0];
    const aptId = apt._id;
    const petId = apt.petId._id || apt.petId;

    // Lấy Medical Record
    const mrRes = await fetchApi(`/medical-records?appointmentId=${aptId}`, 'GET', undefined, token);
    const mrId = (mrRes.data.items && mrRes.data.items.length > 0) ? mrRes.data.items[0]._id : (mrRes.data.length > 0 ? mrRes.data[0]._id : null);

    // Lấy Thuốc (Paracetamol dạng ml)
    const medsRes = await fetchApi('/medications', 'GET', undefined, token);
    const paraMed = medsRes.data.items ? medsRes.data.items.find((m: any) => m.code === 'MED-PARA-150') : medsRes.data.find((m: any) => m.code === 'MED-PARA-150');
    console.log(`Thuốc được chọn: ${paraMed.name} (Giá: ${paraMed.sellingPrice} VND / ${paraMed.baseUnit})`);

    // Tạo Prescription
    console.log('\n--- 1. Create Prescription ---');
    const prRes = await fetchApi('/prescriptions', 'POST', {
      petId,
      medicalRecordId: mrId,
      appointmentId: aptId,
      medications: [
        {
          medicationId: paraMed._id,
          dosageAmount: 250, // 250mg
          dosageUnit: 'mg',
          frequency: 'BID', // 2 lần/ngày
          durationDays: 7,
          instructions: 'Uống sau ăn',
          overrideReason: 'Test'
        }
      ]
    }, token);
    console.log('✓ Tạo Prescription thành công:', prRes.data.data ? prRes.data.data._id : prRes.data._id);

    // Tính tiền hóa đơn
    console.log('\n--- 2. Generate Invoice ---');
    const invoiceRes = await fetchApi('/payments/invoices', 'POST', {
      referenceId: aptId,
      serviceType: 'MEDICAL',
      payload: {
        examinationFee: 150000 // Phí khám bệnh
      }
    }, token);
    
    console.log('✓ Hóa đơn được tạo thành công:');
    console.dir(invoiceRes.data.data || invoiceRes.data, { depth: null });

  } catch (error: any) {
    console.error('Lỗi xảy ra:', error.message);
  }
}

runTest();
