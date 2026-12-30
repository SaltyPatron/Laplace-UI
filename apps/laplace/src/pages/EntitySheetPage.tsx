import { useNavigate, useParams } from 'react-router-dom';
import { CharacterSheet } from '@laplace/substrate-controls';

export function EntitySheetPage() {
  const { idHex = '' } = useParams();
  const navigate = useNavigate();

  return (
    <CharacterSheet
      entityId={idHex}
      onSelectEntity={(ent) => navigate(`/entity/${ent.id.toLowerCase()}`)}
      onAsk={(ent) =>
        navigate(`/ask?subject=${ent.ref.id.toLowerCase()}&label=${encodeURIComponent(ent.ref.label || ent.ref.id)}`)
      }
      onCompare={(ent) => navigate(`/compare?x=${ent.ref.id.toLowerCase()}`)}
      onInspectJson={(ent) => {
        window.location.href = `/developers?id=${ent.ref.id.toLowerCase()}`;
      }}
    />
  );
}
