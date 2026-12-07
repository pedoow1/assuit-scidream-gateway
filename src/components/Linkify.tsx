import { Fragment } from "react";

// بيلقط أي رابط (http/https أو حتى "www.example.com" أو "google.com" من غير
// بروتوكول) وسط أي نص عادي.
const URL_RE = /((?:https?:\/\/)[^\s<]+|(?:www\.)[^\s<]+\.[a-z]{2,}[^\s<]*|\b[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s<]*)?\b)/gi;

function isLikelyUrl(part: string) {
  // عشان ميعتبرش أي كلمة فيها نقطة (زي "1.5" أو "ملف.pdf" الموجود بشكل تاني) رابط،
  // لازم يبقى فيه دومين معروف الشكل (كلمة.حروف) أو يبدأ بـhttp/www فعلاً.
  // (كان فيه باگ هنا بيطلب نقطتين بدل واحدة، فدومين زي "google.com" من غير
  // www كان بيتعرف كرابط في الـ regex الأساسي بس بيترفض هنا فيفضل نص عادي.)
  return /^(https?:\/\/|www\.)/i.test(part) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i.test(part);
}

/**
 * بيعرض نص عادي وبيحوّل أي رابط جواه لـ<a> قابل للضغط، بيفتح في تاب جديد.
 * استخدمه بدل ما تحط النص جوه <p>/<span> مباشرة في أي مكان (منشورات،
 * إعلانات، رسايل خاص، جروبات، إلخ).
 */
export function Linkify({ text, className }: { text: string; className?: string }) {
  const parts = text.split(URL_RE);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part && isLikelyUrl(part)) {
          const href = /^https?:\/\//i.test(part) ? part : `https://${part}`;
          return (
            <a
              key={i}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-accent underline underline-offset-2 hover:opacity-80"
            >
              {part}
            </a>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </span>
  );
}
