import React from 'react';

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  milestoneHint: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  milestoneHint,
}) => {
  return (
    <div
      className="card"
      style={{
        textAlign: 'center',
        padding: '48px 24px',
        maxWidth: 520,
        margin: '32px auto',
      }}
    >
      <div style={{ fontSize: '3.2rem', marginBottom: 12 }}>{icon}</div>
      <h2 style={{ margin: '0 0 8px', fontSize: '1.3rem' }}>{title}</h2>
      <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
        {description}
      </p>
      <span className="badge" style={{ background: 'var(--mint)', color: '#1F5B42' }}>
        {milestoneHint}
      </span>
    </div>
  );
};
