import { useQuery } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { useTranslations } from 'use-intl';
import * as v from 'valibot';

import { Button } from '@/components/button/button';
import { Field } from '@/components/field/field';
import { LiveNotice } from '@/components/notice/live-notice';
import { Notice } from '@/components/notice/notice';
import { profileQuery } from '@/lib/api';
import { useUser } from '@/lib/auth';
import { useOnline } from '@/lib/offline';
import { NICKNAME_MAX_LENGTH, nicknameSchema } from '@core/account/profile';
import { personName } from '@core/groups/shared-group';

import { useProfileActions } from './use-profile-actions';

import './profile.css';

type Failure = 'saveFailed' | 'removeFailed';

// The nickname the person's friends see; changing it needs a connection
const Profile = () => {
    const t = useTranslations('settings.profile');
    const user = useUser();
    const online = useOnline();
    const { data: profile } = useQuery(profileQuery());
    const { save } = useProfileActions();
    const hintId = useId();

    const stored = profile?.nickname ?? null;
    // What the person typed, over the stored nickname until it is saved, so an answer that comes late never replaces it
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);
    const [failure, setFailure] = useState<Failure | null>(null);
    const [busy, setBusy] = useState(false);
    const value = draft ?? stored ?? '';

    const send = async (nickname: string | null, onFailure: Failure) => {
        const sent = draft;
        setInvalid(false);
        setFailure(null);
        setBusy(true);
        try {
            await save(nickname);
            // What was typed while it was on its way stays
            setDraft((current) => (current === sent ? null : current));
        } catch {
            setFailure(onFailure);
        } finally {
            setBusy(false);
        }
    };

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const typed = value.trim();
        if (typed && !v.is(nicknameSchema, typed)) {
            setInvalid(true);
            return;
        }
        // An empty field takes the nickname away
        void send(typed || null, 'saveFailed');
    };

    return (
        <section className="profile">
            <h2>{t('title')}</h2>
            <p className="hint" id={hintId}>
                {t('hint', { name: personName({ nickname: null, name: profile?.name ?? user.name }) })}
            </p>
            <LiveNotice>{!online && t('offline')}</LiveNotice>
            <form className="profile__form" onSubmit={handleSubmit}>
                <Field
                    label={t('label')}
                    describedBy={hintId}
                    error={invalid ? t('invalid') : null}
                    clear={
                        stored === null
                            ? undefined
                            : {
                                  label: t('remove'),
                                  disabled: !online || busy,
                                  onClear: () => void send(null, 'removeFailed'),
                              }
                    }
                    actions={
                        <Button disabled={!online || busy} type="submit">
                            {t('save')}
                        </Button>
                    }
                >
                    {(control) => (
                        <input
                            {...control}
                            autoComplete="nickname"
                            disabled={!online}
                            maxLength={NICKNAME_MAX_LENGTH}
                            type="text"
                            value={value}
                            onChange={(event) => {
                                setDraft(event.target.value);
                                setInvalid(false);
                            }}
                        />
                    )}
                </Field>
                {failure && (
                    <Notice tone="danger" role="alert">
                        {t(failure)}
                    </Notice>
                )}
            </form>
        </section>
    );
};

export { Profile };
