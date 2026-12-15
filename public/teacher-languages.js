export function teachingLanguages(teacher) {
  return teacher?.teachingLanguages ?? (teacher?.lang ? [teacher.lang] : []);
}

export const koreanLevels = ['기초 소통', '일상 대화', '원활한 소통', '모국어 수준'];
