import { cleanBusiness, EMPTY_BUSINESS, parseBusiness, validateBusiness } from './model';

describe('business details', () => {
  it('reads the stored JSON and tolerates junk', () => {
    expect(parseBusiness('{"name":"Sai Poultry","phone":9876543210}')).toEqual({ ...EMPTY_BUSINESS, name: 'Sai Poultry' });
    expect(parseBusiness('oops')).toEqual(EMPTY_BUSINESS);
    expect(parseBusiness(null)).toEqual(EMPTY_BUSINESS);
  });

  it('checks phone and GSTIN only when given', () => {
    expect(validateBusiness(EMPTY_BUSINESS)).toEqual({});
    expect(validateBusiness({ ...EMPTY_BUSINESS, phone: '12345', gstNumber: 'ABC' })).toEqual({ phone: 'invalid', gstNumber: 'invalid' });
    expect(validateBusiness({ ...EMPTY_BUSINESS, gstNumber: '27aapfu0939f1zv' })).toEqual({});
  });

  it('tidies before saving', () => {
    expect(cleanBusiness({ name: ' Sai ', phone: ' 98 ', address: ' Beed ', gstNumber: '27aapfu0939f1zv ' })).toEqual({
      name: 'Sai',
      phone: '98',
      address: 'Beed',
      gstNumber: '27AAPFU0939F1ZV',
    });
  });
});
