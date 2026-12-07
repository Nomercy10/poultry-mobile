import { acceptBody, type InvitePreview, parseInviteToken, signupBody, validateAccept, validateSignup } from './onboarding';

const token = 'a1b2c3'.repeat(16);

const form = {
  name: 'Rahul Shinde',
  email: ' Rahul@Example.com ',
  phone: '98765 43210',
  password: 'Strong123',
  organizationName: 'Shinde Poultry',
  farmName: 'Main farm',
  farmLocation: '',
};

describe('sign-up form', () => {
  it('accepts a complete form and sends it the way the server wants', () => {
    expect(validateSignup(form)).toEqual({});
    expect(signupBody(form)).toEqual({
      name: 'Rahul Shinde',
      email: 'rahul@example.com',
      password: 'Strong123',
      phone: '+919876543210',
      organizationName: 'Shinde Poultry',
      farmName: 'Main farm',
    });
  });

  it('leaves out an empty phone and keeps a location', () => {
    const body = signupBody({ ...form, phone: '  ', farmLocation: ' Baramati ' });
    expect(body).not.toHaveProperty('phone');
    expect(body.farmLocation).toBe('Baramati');
  });

  it('names each missing or wrong field', () => {
    expect(validateSignup({ ...form, name: 'R', email: 'nope', phone: '123', password: 'weak', organizationName: ' ', farmName: '' })).toEqual({
      name: 'required',
      email: 'invalid',
      phone: 'invalid',
      password: 'tooShort',
      organizationName: 'required',
      farmName: 'required',
    });
  });
});

describe('reading a pasted invite', () => {
  it('takes the token from the app link, the web link or on its own', () => {
    expect(parseInviteToken(`poultry://invite/${token}`)).toBe(token);
    expect(parseInviteToken(`https://poultry.example.com/invite/${token}`)).toBe(token);
    expect(parseInviteToken(`  ${token}\n`)).toBe(token);
    expect(parseInviteToken(`Join Shinde Poultry: poultry://invite/${token} (7 days)`)).toBe(token);
  });

  it('refuses text that has no token', () => {
    expect(parseInviteToken('')).toBeNull();
    expect(parseInviteToken('hello')).toBeNull();
    expect(parseInviteToken('poultry://invite/')).toBeNull();
  });
});

describe('accepting an invite', () => {
  const newPerson: InvitePreview = { organization: { name: 'Farm' }, role: 'WORKER', email: 'w@x.com', phone: null, expiresAt: '', hasAccount: false };
  const byPhone: InvitePreview = { ...newPerson, email: null, phone: '+919876543210' };
  const existing: InvitePreview = { ...newPerson, hasAccount: true };

  it('needs only the password from someone who already has a login', () => {
    expect(validateAccept(existing, { name: '', email: '', password: '' })).toEqual({ password: 'required' });
    expect(validateAccept(existing, { name: '', email: '', password: 'old-weak' })).toEqual({});
    expect(acceptBody(token, existing, { name: 'Ignored', email: '', password: 'old-weak' })).toEqual({ token, password: 'old-weak' });
  });

  it('needs a name and strong password from a new person, and an email when invited by phone', () => {
    expect(validateAccept(newPerson, { name: '', email: '', password: 'weak' })).toEqual({ name: 'required', password: 'tooShort' });
    expect(validateAccept(byPhone, { name: 'Sunil', email: 'bad', password: 'Strong123' })).toEqual({ email: 'invalid' });
    expect(acceptBody(token, byPhone, { name: ' Sunil ', email: ' S@X.com ', password: 'Strong123' })).toEqual({
      token,
      password: 'Strong123',
      name: 'Sunil',
      email: 's@x.com',
    });
    expect(acceptBody(token, newPerson, { name: 'Sunil', email: 'typed@x.com', password: 'Strong123' })).not.toHaveProperty('email');
  });
});
