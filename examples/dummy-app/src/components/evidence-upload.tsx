'use client';

import {
  Badge,
  Button,
  CloseIcon,
  FileUpload,
  type FileRejectionReason,
  formatFileSize,
} from '@open-earth-foundation/gds-react';
import { useRef, useState } from 'react';

const MAX_SIZE = 20_000_000;
const WHY: Record<FileRejectionReason, string> = {
  type: 'Add a PDF or a spreadsheet',
  size: 'Add a file up to 20 MB',
  count: 'Add one file at a time',
};

interface Picked {
  id: number;
  name: string;
  size: number;
  error?: string;
}

/**
 * GDS FileUpload, honestly: the files are listed in this browser tab and go
 * nowhere. Nothing is uploaded or saved, and the list says so.
 */
export function EvidenceUpload({ readOnly }: { readOnly: boolean }) {
  const [files, setFiles] = useState<Picked[]>([]);
  const [news, setNews] = useState('');
  const next = useRef(0);

  return (
    <div className="stack">
      <FileUpload.Dropzone
        label="Click or drag to add source documents"
        description={readOnly ? 'Read only while viewing as someone.' : 'PDF or spreadsheet · up to 20 MB'}
        accept=".pdf,.xlsx,.xls,.csv,application/pdf"
        maxSize={MAX_SIZE}
        multiple
        disabled={readOnly}
        onFiles={(accepted, rejected) => {
          const added: Picked[] = [
            ...accepted.map((file) => ({ id: next.current++, name: file.name, size: file.size })),
            ...rejected.map(({ file, reason }) => ({ id: next.current++, name: file.name, size: file.size, error: WHY[reason] })),
          ];
          setFiles((current) => [...current, ...added]);
          setNews(
            [
              accepted.length ? `${accepted.length} ${accepted.length === 1 ? 'file' : 'files'} listed` : '',
              rejected.length ? `${rejected.length} not added` : '',
            ]
              .filter(Boolean)
              .join(', ') + '.',
          );
        }}
      />
      {files.length > 0 ? (
        <FileUpload.List aria-label="Documents you added">
          {files.map((file) => (
            <FileUpload.Item key={file.id} name={file.name} meta={formatFileSize(file.size, 'en-GB')} error={file.error}>
              {file.error ? null : <Badge kind="neutral">Not uploaded</Badge>}
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={`Remove ${file.name}`}
                onClick={() => {
                  setFiles((current) => current.filter((other) => other.id !== file.id));
                  setNews(`${file.name} removed.`);
                }}
              >
                <CloseIcon />
              </Button>
            </FileUpload.Item>
          ))}
        </FileUpload.List>
      ) : null}
      <p className="card-note">
        Example only: files stay in this browser tab. Nothing is uploaded or saved, and the list is gone when you leave the
        page.
      </p>
      <p className="visually-hidden" aria-live="polite">
        {news}
      </p>
    </div>
  );
}
