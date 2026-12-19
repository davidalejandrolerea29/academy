import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { isStageAccess, stageLearningRequest, stageRenewalPath } from '../../services/stageLearning';
import type { StageAccess } from '../../services/stageLearning';
import BrandLoader from '../UI/BrandLoader';

export default function StudentPaymentGate({token, children}: {token: string;children: ReactNode}) {
  const { pathname } = useLocation();
  const [retry,setRetry] = useState(0);
  const [result,setResult] = useState<{access?: StageAccess; error?: true; token: string; pathname: string; retry: number}>();
  const current = result?.token === token && result?.pathname === pathname && result.retry === retry ? result : null;
  useEffect(() => {
    const controller = new AbortController();
    stageLearningRequest<unknown>('/access',{token, signal:controller.signal}).then(data => {
      if (!isStageAccess(data)) throw new Error('malformed access response');
      if (!controller.signal.aborted) setResult({access:data,token,pathname,retry});
    }).catch(() => { if (!controller.signal.aborted) setResult({error:true,token,pathname,retry}); });
    return () => controller.abort();
  },[token,pathname,retry]);
  if (!current) return <div className="auth-page flex min-h-screen items-center justify-center"><BrandLoader label="Verificando tu acceso…" /></div>;
  if (current.error) return <main className="mx-auto max-w-xl space-y-4 p-6">
    <h1 className="text-xl font-bold">No pudimos verificar tu acceso</h1>
    <p role="alert">Volvé a intentar o revisá el estado del plan.</p>
    <button type="button" onClick={() => setRetry(retry+1)} className="rounded-lg bg-teal-900 px-4 py-2 font-bold text-white">Reintentar</button>
    <Link to={stageRenewalPath} className="ml-4 font-semibold underline">Ver mi plan</Link>
  </main>;
  if (current.access?.status !== 'active' || current.access.needsPayment) return <Navigate to={stageRenewalPath} replace />;
  return <>{children}</>;
}
