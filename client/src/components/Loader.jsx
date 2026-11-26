export default function Loader({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <p className="animate-pulse font-pixel text-xs">{label}</p>
    </div>
  );
}
