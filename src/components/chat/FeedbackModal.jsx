import React, { useState } from 'react';
import { X, Heart, ThumbsDown, Check } from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useLanguage } from '../../context/LanguageContext';

export default function FeedbackModal() {
  const { activeFeedbackModal, setActiveFeedbackModal, submitFeedback } = useChat();
  const { t } = useLanguage();

  const [type, setType] = useState(activeFeedbackModal?.type || 'like');
  const [choice, setChoice] = useState('');
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!activeFeedbackModal) return null;

  const likeOptions = [
    t('likeOpt1'),
    t('likeOpt2'),
    t('likeOpt3'),
    t('likeOpt4'),
    t('likeOpt5')
  ];

  const dislikeOptions = [
    t('dislikeOpt1'),
    t('dislikeOpt2'),
    t('dislikeOpt3'),
    t('dislikeOpt4'),
    t('dislikeOpt5')
  ];

  const currentOptions = type === 'like' ? likeOptions : dislikeOptions;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!choice) return;
    submitFeedback(activeFeedbackModal.messageId, type, choice, comment);
    setSubmitted(true);
  };

  const handleClose = () => {
    setActiveFeedbackModal(null);
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="feedback-modal" onClick={(e) => e.stopPropagation()}>
        {!submitted ? (
          <>
            <div className="feedback-heading">
              <div>
                <h2>{t('shareFeedback')}</h2>
                <p>{t('feedbackPrompt')}</p>
              </div>
              <button className="feedback-close" onClick={handleClose} aria-label={t('close')}>
                <X size={18} />
              </button>
            </div>

            <div className="feedback-type-row">
              <button
                className={type === 'like' ? 'selected-like' : ''}
                onClick={() => { setType('like'); setChoice(''); }}
                type="button"
              >
                <Heart size={16} /> {t('like')}
              </button>
              <button
                className={type === 'dislike' ? 'selected-dislike' : ''}
                onClick={() => { setType('dislike'); setChoice(''); }}
                type="button"
              >
                <ThumbsDown size={16} /> {t('dislike')}
              </button>
            </div>

            <h3>{type === 'like' ? t('whatLiked') : t('whatImproved')}</h3>

            <div className="feedback-options">
              {currentOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={choice === option ? 'chosen' : ''}
                  onClick={() => setChoice(option)}
                >
                  <span className="feedback-radio">
                    {choice === option ? <Check size={13} strokeWidth={3} /> : null}
                  </span>
                  {option}
                </button>
              ))}
            </div>

            <label className="feedback-comment-label" htmlFor="feedback-comment">
              {t('additionalComments')} <span>{t('optional')}</span>
            </label>
            <textarea
              id="feedback-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('tellMore')}
              rows={3}
            />

            <button
              className="feedback-submit"
              disabled={!choice}
              onClick={handleSubmit}
              type="button"
            >
              {t('submitFeedback')}
            </button>
            <p className="feedback-note">{t('feedbackNote')}</p>
          </>
        ) : (
          <div className="feedback-success">
            <div className="feedback-success-icon"><Check size={28} strokeWidth={3} /></div>
            <h2>{t('feedbackThanks')}</h2>
            <p>{t('feedbackThanksDesc')}</p>
            <button className="feedback-submit" onClick={handleClose} type="button">
              {t('done')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
