import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authApi } from '../api';
import { Mail, Lock, User, Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function Auth() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(location.pathname === '/login');
  const [showPassword, setShowPassword] = useState(false);
  
  // Login State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  
  // Signup State
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [tempToken, setTempToken] = useState('');

  useEffect(() => {
    setIsLogin(location.pathname === '/login');
    setError('');
    setSuccessMessage('');
  }, [location.pathname]);

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(loginEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    if (loginPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.login(loginEmail, loginPassword);
      if (res.twoFactorRequired) {
        setTwoFactorRequired(true);
        setTempToken(res.tempToken);
        setLoading(false);
        return;
      }
      window.location.href = '/'; // Force reload to update auth state
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (signupName.trim().length < 2) {
      setError('Name must be at least 2 characters');
      return;
    }

    if (!validateEmail(signupEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await authApi.signup(signupName, signupEmail, signupPassword);
      setIsLogin(true);
      window.history.pushState({}, '', '/login');
      setSuccessMessage('Account created successfully! Please log in.');
      setLoginEmail(signupEmail);
      setLoginPassword('');
      setSignupName('');
      setSignupEmail('');
      setSignupPassword('');
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setError('');
      
      const res = await fetch('/api/auth/google/url');
      const { url } = await res.json();
      
      const width = 500;
      const height = 600;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      
      const popup = window.open(
        url,
        'google-login',
        `width=${width},height=${height},left=${left},top=${top}`
      );
      
      if (!popup) {
        setError('Popup blocked. Please allow popups for this site.');
        return;
      }

      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
          const { token, user } = event.data;
          localStorage.setItem('token', token);
          localStorage.setItem('user', JSON.stringify(user));
          window.location.href = '/';
        }
      };

      window.addEventListener('message', handleMessage);
      
      // Cleanup listener when popup closes
      const checkPopup = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkPopup);
          setLoading(false);
          window.removeEventListener('message', handleMessage);
        }
      }, 1000);

    } catch (err: any) {
      setError('Failed to initiate Google Sign-In');
      setLoading(false);
    }
  };

  const handle2FAVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (twoFactorCode.length !== 6) {
      setError('Please enter a valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
      await authApi.verifyLogin2FA(twoFactorCode, tempToken);
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'Invalid 2FA code');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setError('');
    setSuccessMessage('');
    setShowPassword(false);
    window.history.pushState({}, '', !isLogin ? '/login' : '/signup');
  };

  return (
    <div className="min-h-screen bg-[#080404] flex items-center justify-center p-6 relative overflow-hidden font-sans">
      <div className={`auth-container ${!isLogin ? 'active' : ''}`}>
        <span className="curved-shape"></span>
        <span className="curved-shape2"></span>

        <div className="form-box Login">
          {twoFactorRequired ? (
            <>
              <h2 className="animation text-[32px] text-white font-bold text-center" style={{ '--li': 0, '--S': 21 } as any}>2FA Verify</h2>
              <p className="animation text-white/50 text-xs text-center mt-2" style={{ '--li': 0.5, '--S': 21.5 } as any}>
                Enter the 6-digit code from your authenticator app.
              </p>

              {error && (
                <div className="animation flex items-center gap-2 text-red-500 text-xs mt-4 justify-center" style={{ '--li': 0.5, '--S': 21.5 } as any}>
                  <AlertCircle className="w-3 h-3" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handle2FAVerify} className="mt-8">
                <div className="input-box animation" style={{ '--li': 1, '--S': 22 } as any}>
                  <input 
                    type="text" 
                    required 
                    maxLength={6}
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                    className="text-center text-2xl tracking-[0.5em] font-mono"
                  />
                  <label className="!left-1/2 !-translate-x-1/2">Verification Code</label>
                </div>
                
                <button type="submit" className="btn animation mt-8" style={{ '--li': 3, '--S': 24 } as any} disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify & Login'}
                </button>

                <div className="regi-link animation" style={{ '--li': 4, '--S': 25 } as any}>
                  <p><button type="button" onClick={() => {
                    setTwoFactorRequired(false);
                    setTwoFactorCode('');
                    setTempToken('');
                    setError('');
                  }}>Back to Login</button></p>
                </div>
              </form>
            </>
          ) : (
            <>
              <h2 className="animation text-[32px] text-white font-bold text-center" style={{ '--li': 0, '--S': 21 } as any}>Login</h2>
              
              {error && isLogin && (
                <div className="animation flex items-center gap-2 text-red-500 text-xs mt-4 justify-center" style={{ '--li': 0.5, '--S': 21.5 } as any}>
                  <AlertCircle className="w-3 h-3" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && isLogin && (
                <div className="animation flex items-center gap-2 text-green-500 text-xs mt-4 justify-center" style={{ '--li': 0.5, '--S': 21.5 } as any}>
                  <AlertCircle className="w-3 h-3" />
                  <span>{successMessage}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-4">
                <div className="input-box animation" style={{ '--li': 1, '--S': 22 } as any}>
                  <input 
                    type="email" 
                    required 
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                  <label>Email Address</label>
                  <Mail className="absolute right-0 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-white/50" />
                </div>
                <div className="input-box animation" style={{ '--li': 2, '--S': 23 } as any}>
                  <input 
                    type={showPassword ? "text" : "password"} 
                    required 
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                  <label>Password</label>
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                  </button>
                </div>
                <div className="animation flex justify-end -mt-2 mb-4" style={{ '--li': 2.5, '--S': 23.5 } as any}>
                  <button 
                    type="button" 
                    onClick={() => navigate('/forgot-password')}
                    className="text-xs text-white/50 hover:text-[#ff2770] transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
                <button type="submit" className="btn animation" style={{ '--li': 3, '--S': 24 } as any} disabled={loading}>
                  {loading ? 'Processing...' : 'Login'}
                </button>
                
                <div className="animation mt-4" style={{ '--li': 3.5, '--S': 24.5 } as any}>
                  <button 
                    type="button" 
                    onClick={handleGoogleSignIn}
                    className="w-full py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-medium hover:bg-white/10 transition-all flex items-center justify-center gap-3"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
                    Sign in with Google
                  </button>
                </div>
                <div className="regi-link animation" style={{ '--li': 4, '--S': 25 } as any}>
                  <p>Don't have an account? <button type="button" onClick={toggleMode}>Sign Up</button></p>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="info-content Login">
          <h2 className="animation text-[36px] font-bold uppercase text-white" style={{ '--li': 17, '--S': 0 } as any}>WELCOME BACK!</h2>
          <p className="animation text-sm mt-2 text-white/70" style={{ '--li': 18, '--S': 1 } as any}>
            Access your security dashboard and monitor your infrastructure in real-time.
          </p>
        </div>

        <div className="form-box Register">
          <h2 className="animation text-[32px] text-white font-bold text-center" style={{ '--li': 17, '--S': 0 } as any}>Register</h2>
          
          {error && !isLogin && (
            <div className="animation flex items-center gap-2 text-red-500 text-xs mt-4 justify-center" style={{ '--li': 17.5, '--S': 0.5 } as any}>
              <AlertCircle className="w-3 h-3" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSignup} className="mt-4">
            <div className="input-box animation" style={{ '--li': 18, '--S': 1 } as any}>
              <input 
                type="text" 
                required 
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
              />
              <label>Full Name</label>
              <User className="absolute right-0 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-white/50" />
            </div>
            <div className="input-box animation" style={{ '--li': 19, '--S': 2 } as any}>
              <input 
                type="email" 
                required 
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
              />
              <label>Email Address</label>
              <Mail className="absolute right-0 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-white/50" />
            </div>
            <div className="input-box animation" style={{ '--li': 20, '--S': 3 } as any}>
              <input 
                type={showPassword ? "text" : "password"} 
                required 
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
              />
              <label>Password</label>
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
              </button>
            </div>
            <button type="submit" className="btn animation" style={{ '--li': 21, '--S': 4 } as any} disabled={loading}>
              {loading ? 'Creating Account...' : 'Register'}
            </button>

            <div className="animation mt-4" style={{ '--li': 21.5, '--S': 4.5 } as any}>
              <button 
                type="button" 
                onClick={handleGoogleSignIn}
                className="w-full py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-medium hover:bg-white/10 transition-all flex items-center justify-center gap-3"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
                Sign up with Google
              </button>
            </div>
            <div className="regi-link animation" style={{ '--li': 22, '--S': 5 } as any}>
              <p>Already have an account? <button type="button" onClick={toggleMode}>Sign In</button></p>
            </div>
          </form>
        </div>

        <div className="info-content Register">
          <h2 className="animation text-[36px] font-bold uppercase text-white" style={{ '--li': 0, '--S': 21 } as any}>JOIN THE ELITE</h2>
          <p className="animation text-sm mt-2 text-white/70" style={{ '--li': 1, '--S': 22 } as any}>
            Create an account to start your first security assessment and protect your data.
          </p>
        </div>
      </div>
    </div>
  );
}
