import { ConfirmSheet } from '@/components/ConfirmSheet';
import { formatDays, formatLongDate, formatShortDate } from '@/lib/format';
import { useUiStore } from '@/state/uiStore';

const LISTED = 4;

/** Asked before saving, on top of whatever form started the change. */
export function RepeatQuestion() {
  const question = useUiStore((state) => state.repeatQuestion);
  const setRepeatQuestion = useUiStore((state) => state.setRepeatQuestion);
  if (!question) return null;
  const { extras, answer } = question;
  const [first] = extras;
  if (!first) return null;
  const single = extras.length === 1;

  return (
    <ConfirmSheet
      title={single ? `${first.typeName} quedaría repetido` : 'Habría adicionales repetidos'}
      onClose={() => {
        setRepeatQuestion(null);
        // After accepting this does nothing: only the first answer counts.
        answer(false);
      }}
      actions={[
        {
          label: single ? 'Guardar y quitar el adicional' : `Guardar y quitar ${extras.length} adicionales`,
          variant: 'primary',
          run: async () => {
            answer(true);
            return null;
          },
        },
      ]}
      cancelLabel='No cambiar nada'
    >
      {single ? (
        <p>
          El {formatLongDate(first.date)} ya tienes {first.typeName} como adicional. Con este cambio también sería tu turno
          principal.
        </p>
      ) : (
        <>
          <p>Con este cambio, el turno principal sería igual a un adicional que ya tienes en {formatDays(new Set(extras.map((extra) => extra.date)).size)}:</p>
          <ul className='rounded-control bg-muted/12 px-3 py-2 text-ink'>
            {extras.slice(0, LISTED).map((extra) => (
              <li key={extra.extraId}>
                {formatShortDate(extra.date)}, <strong className='font-semibold'>{extra.typeName}</strong>
              </li>
            ))}
            {extras.length > LISTED ? <li>y {extras.length - LISTED} más</li> : null}
          </ul>
        </>
      )}
      <p>Si prefieres conservarlo, no cambies nada y edita primero el adicional.</p>
    </ConfirmSheet>
  );
}
