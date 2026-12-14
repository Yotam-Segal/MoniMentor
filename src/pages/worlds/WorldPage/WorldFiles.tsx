import { useRef, useState, type DragEvent } from 'react';
import Card from '@/components/ui/Card.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import { compactDate } from '@/lib/format.ts';
import type { WorldFile, WorldPageData } from '@shared/types.ts';
import { ACCEPTED_FILES } from './WorldPage.store.ts';
import { sizeLabel } from './WorldPage.utils.ts';

type WorldFilesProps = {
  page: WorldPageData;
  /** The world's API address; a file downloads from under it. */
  url: string;
  busy: boolean;
  /** The name of the file being uploaded now, or ''. */
  reading: string;
  onAdd: (files: File[]) => void;
  onDelete: (fileId: string) => void;
};

// The files that explain the world: added by picking or dropping, downloaded, deleted.
export default function WorldFiles({ page, url, busy, reading, onAdd, onDelete }: WorldFilesProps) {
  const { files } = page.world;
  return (
    <Card title="📎 קבצים שמסבירים את העולם">
      <DropZone busy={busy} onAdd={onAdd} />
      {reading && (
        <div className="progresslog" role="status">
          <ol>
            <li className="running">
              <span className="spinner" />
              מעלה וקורא את „{reading}”…
            </li>
          </ol>
        </div>
      )}
      {files.length === 0 && <p className="muted">עוד אין קבצים.</p>}
      <ul className="plain filelist">
        {files.map((f) => (
          <FileRow key={f.id} file={f} url={url} busy={busy} onDelete={onDelete} />
        ))}
      </ul>
      {page.tooLong && (
        <p className="muted small">
          יש כאן הרבה טקסט: בכל בקשה הסוכנים קוראים רק חלק מהקבצים הארוכים.
        </p>
      )}
    </Card>
  );
}

function DropZone({ busy, onAdd }: Pick<WorldFilesProps, 'busy' | 'onAdd'>) {
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setOver(true);
  };
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onAdd([...e.dataTransfer.files]);
  };

  return (
    <div
      className={`dropzone ${over ? 'over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
    >
      <button type="button" disabled={busy} onClick={() => picker.current.click()}>
        ➕ הוספת קבצים
      </button>
      <small className="muted">
        או גררו לכאן. PDF, Word (docx) וקובצי טקסט, עד 10MB. קריאת PDF נעשית על ידי המודל.
      </small>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={ACCEPTED_FILES}
        onChange={(e) => {
          onAdd([...e.target.files]);
          e.target.value = ''; // the same file can be picked again
        }}
      />
    </div>
  );
}

type FileRowProps = { file: WorldFile } & Pick<WorldFilesProps, 'url' | 'busy' | 'onDelete'>;

function FileRow({ file: f, url, busy, onDelete }: FileRowProps) {
  return (
    <li>
      <span>
        <a href={`${url}/files/${f.id}`} download={f.name}>
          <bdi>{f.name}</bdi>
        </a>
        <small className="muted">
          {' '}
          · {sizeLabel(f.size)} · {compactDate(f.addedAt)}
          {f.cut ? ' · נשמר רק חלק מהטקסט' : ''}
        </small>
      </span>
      <span className="orgfilter">
        <ConfirmButton
          label="מחק"
          yesLabel="כן, מחק"
          noLabel="לא"
          disabled={busy}
          onConfirm={() => onDelete(f.id)}
        />
      </span>
    </li>
  );
}
