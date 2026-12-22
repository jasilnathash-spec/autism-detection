// M-CHAT-R style 20-item questionnaire (Robins et al.).
// `riskAnswer` is the answer that counts as a risk response.
// NOTE: wording is paraphrased for this prototype; use the official licensed
// M-CHAT-R/F text (mchatscreen.com) before any real-world deployment.
const questions = [
  { id: 1, text: 'If you point at something across the room, does your child look at it?', riskAnswer: 'no' },
  { id: 2, text: 'Have you ever wondered if your child might be deaf?', riskAnswer: 'yes' },
  { id: 3, text: 'Does your child play pretend or make-believe?', riskAnswer: 'no' },
  { id: 4, text: 'Does your child like climbing on things?', riskAnswer: 'no' },
  { id: 5, text: 'Does your child make unusual finger movements near their eyes?', riskAnswer: 'yes' },
  { id: 6, text: 'Does your child point with one finger to ask for something or get help?', riskAnswer: 'no' },
  { id: 7, text: 'Does your child point with one finger to show you something interesting?', riskAnswer: 'no' },
  { id: 8, text: 'Is your child interested in other children?', riskAnswer: 'no' },
  { id: 9, text: 'Does your child show you things by bringing them to you or holding them up?', riskAnswer: 'no' },
  { id: 10, text: 'Does your child respond when you call their name?', riskAnswer: 'no' },
  { id: 11, text: 'When you smile at your child, do they smile back?', riskAnswer: 'no' },
  { id: 12, text: 'Does your child get upset by everyday noises?', riskAnswer: 'yes' },
  { id: 13, text: 'Does your child walk?', riskAnswer: 'no' },
  { id: 14, text: 'Does your child look you in the eye when you talk, play, or dress them?', riskAnswer: 'no' },
  { id: 15, text: 'Does your child try to copy what you do?', riskAnswer: 'no' },
  { id: 16, text: 'If you turn your head to look at something, does your child look around to see what you are looking at?', riskAnswer: 'no' },
  { id: 17, text: 'Does your child try to get you to watch them?', riskAnswer: 'no' },
  { id: 18, text: 'Does your child understand when you tell them to do something (without gestures)?', riskAnswer: 'no' },
  { id: 19, text: 'If something new happens, does your child look at your face to see how you feel?', riskAnswer: 'no' },
  { id: 20, text: 'Does your child like movement activities (e.g. being swung or bounced)?', riskAnswer: 'no' },
];

module.exports = { questions };
