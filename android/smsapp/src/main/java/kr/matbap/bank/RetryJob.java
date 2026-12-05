package kr.matbap.bank;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** 인터넷이 끊겨 못 보낸 문자를 다시 보냄 */
public class RetryJob extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            boolean ok = Sender.flush(getApplicationContext());
            jobFinished(params, !ok);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
