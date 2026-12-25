import { Globe, KeyRound } from 'lucide-react';
import {
  siAndroid,
  siApple,
  siBrevo,
  siGithub,
  siGoogle,
  siGooglechrome,
  siGooglegemini,
  siInstagram,
  siNetflix,
  siNotion,
  siRender,
  siResend,
  siSamsung,
  siStripe,
  siVercel,
  siX,
  type SimpleIcon,
} from 'simple-icons';
import type { ApiServiceId, PasswordSiteId } from '../types';

interface IconProps {
  className?: string;
}

function SimpleBrandSvg({ icon, className = 'w-4 h-4' }: { icon: SimpleIcon; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      role="img"
      aria-hidden="true"
      className={className}
    >
      <path d={icon.path} />
    </svg>
  );
}

export function RenderIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siRender} className={className} />;
}

export function GoogleIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siGoogle} className={className} />;
}

export function AppleIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siApple} className={className} />;
}

export function GitHubIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siGithub} className={className} />;
}

export function VercelIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siVercel} className={className} />;
}

export function StripeIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siStripe} className={className} />;
}

export function NotionIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siNotion} className={className} />;
}

export function XIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siX} className={className} />;
}

export function InstagramIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siInstagram} className={className} />;
}

export function NetflixIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siNetflix} className={className} />;
}

export function ResendIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siResend} className={className} />;
}

export function BrevoIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siBrevo} className={className} />;
}

export function GoogleAIStudioIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siGooglegemini} className={className} />;
}

export function SamsungPassIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siSamsung} className={className} />;
}

export function AndroidIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siAndroid} className={className} />;
}

export function ChromeIcon({ className = 'w-4 h-4' }: IconProps) {
  return <SimpleBrandSvg icon={siGooglechrome} className={className} />;
}

export function AmazonIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      role="img"
      aria-hidden="true"
      className={className}
    >
      <path d="M13.958 10.09c0 1.232.029 2.256-.591 3.351-.502.891-1.301 1.438-2.186 1.438-1.214 0-1.922-.924-1.922-2.292 0-2.692 2.415-3.182 4.7-3.182v.685zm3.186 7.705a.66.66 0 0 1-.753.076c-1.059-.879-1.249-1.286-1.832-2.123-1.75 1.785-2.99 2.318-5.261 2.318-2.685 0-4.777-1.656-4.777-4.97 0-2.592 1.404-4.355 3.401-5.222 1.732-.761 4.151-.898 5.999-1.106v-.413c0-.76.061-1.66-.384-2.315-.384-.581-1.123-.822-1.774-.822-1.206 0-2.28.618-2.543 1.901-.054.285-.263.566-.549.58l-3.063-.331c-.258-.058-.544-.266-.472-.66C5.677 1.38 8.711 0 11.439 0c1.391 0 3.208.37 4.304 1.425 1.39 1.301 1.257 3.035 1.257 4.922v4.458c0 1.341.556 1.928 1.078 2.651.184.258.224.568-.011.76-.584.491-1.622 1.404-2.192 1.916l-.731-.337zm3.437 2.261c-2.633 1.94-6.447 2.971-9.73 2.971-4.602 0-8.745-1.703-11.874-4.535-.246-.222-.026-.526.269-.352 3.377 1.965 7.556 3.147 11.873 3.147 2.912 0 6.115-.603 9.062-1.855.444-.189.816.292.4.624zm1.095-1.25c-.336-.431-2.222-.204-3.069-.102-.257.031-.296-.193-.065-.354 1.503-1.057 3.968-.752 4.255-.398.288.356-.076 2.825-1.484 4.004-.216.181-.422.084-.326-.155.317-.791 1.025-2.564.689-2.995z" />
    </svg>
  );
}

export function SiteIcon({ id, className = 'w-4 h-4' }: { id: PasswordSiteId; className?: string }) {
  switch (id) {
    case 'google':
      return <GoogleIcon className={className} />;
    case 'apple':
      return <AppleIcon className={className} />;
    case 'samsung_pass':
      return <SamsungPassIcon className={className} />;
    case 'github':
      return <GitHubIcon className={className} />;
    case 'render':
      return <RenderIcon className={className} />;
    case 'vercel':
      return <VercelIcon className={className} />;
    case 'stripe':
      return <StripeIcon className={className} />;
    case 'notion':
      return <NotionIcon className={className} />;
    case 'amazon':
      return <AmazonIcon className={className} />;
    case 'x':
      return <XIcon className={className} />;
    case 'instagram':
      return <InstagramIcon className={className} />;
    case 'netflix':
      return <NetflixIcon className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export function ApiServiceIcon({ id, className = 'w-4 h-4' }: { id: ApiServiceId; className?: string }) {
  switch (id) {
    case 'google_ai_studio':
      return <GoogleAIStudioIcon className={className} />;
    case 'render':
      return <RenderIcon className={className} />;
    case 'github':
      return <GitHubIcon className={className} />;
    case 'resend':
      return <ResendIcon className={className} />;
    case 'brevo':
      return <BrevoIcon className={className} />;
    default:
      return <KeyRound className={className} />;
  }
}
