#include <QApplication>
#include <QAudioOutput>
#include <QFileDialog>
#include <QKeyEvent>
#include <QMediaPlayer>
#include <QOpenGLWidget>
#include <QPainter>
#include <QScreen>
#include <QTimer>
#include <QVideoFrame>
#include <QVideoSink>
#include <QWindow>

// Native single-output path. Keep only the most recent decoded picture.
class StagePlayer final : public QOpenGLWidget {
    QAudioOutput audio;
    QVideoSink sink;
    QMediaPlayer player;
    QVideoFrame latest;
    QString error;
    bool smoke;
    int display = 0;
public:
    explicit StagePlayer(bool test) : smoke(test) {
        setWindowTitle("Stageworks | Stage Player");
        resize(960, 540);
        player.setAudioOutput(&audio);
        player.setVideoSink(&sink);
        player.setLoops(QMediaPlayer::Infinite);
        connect(&sink, &QVideoSink::videoFrameChanged, this, [this](const QVideoFrame& frame) {
            if (frame.isValid()) {
                latest = frame;
                update();
            }
        });
        connect(&player, &QMediaPlayer::errorOccurred, this,
                [this](QMediaPlayer::Error, const QString& message) {
            error = message;
            update();
            if (smoke) QCoreApplication::exit(2);
        });
    }
    void load(const QString& path) {
        if (path.isEmpty()) return;
        player.stop();
        latest = {};
        error.clear();
        player.setSource(QUrl::fromLocalFile(path));
        player.play();
    }
protected:
    void paintGL() override {
        QPainter painter(this);
        painter.fillRect(rect(), Qt::black);
        painter.setPen(Qt::white);
        if (!error.isEmpty() || !latest.isValid()) {
            painter.drawText(rect(), Qt::AlignCenter, error.isEmpty()
                ? QStringLiteral("O  Open clip     Space  Pause     D  Display     Esc  Return") : error);
            return;
        }
        const QImage image = latest.toImage();
        if (image.isNull()) return;
        QRect target(QPoint(), image.size().scaled(size(), Qt::KeepAspectRatio));
        target.moveCenter(rect().center());
        painter.drawImage(target, image);
        if (smoke) QTimer::singleShot(0, qApp, [] { QCoreApplication::exit(0); });
    }
    void keyPressEvent(QKeyEvent* event) override {
        switch (event->key()) {
        case Qt::Key_O: load(QFileDialog::getOpenFileName(this, "Open clip")); break;
        case Qt::Key_Space:
            if (player.isPlaying()) player.pause(); else player.play();
            break;
        case Qt::Key_D: {
            const auto screens = QApplication::screens();
            if (screens.empty()) return;
            display = (display + 1) % static_cast<int>(screens.size());
            showNormal();
            windowHandle()->setScreen(screens.at(display));
            setGeometry(screens.at(display)->geometry());
            showFullScreen();
            break;
        }
        case Qt::Key_Escape: showNormal(); break;
        case Qt::Key_Left: player.setPosition(qMax<qint64>(0, player.position() - 1000)); break;
        case Qt::Key_Right: player.setPosition(player.position() + 1000); break;
        default: QOpenGLWidget::keyPressEvent(event);
        }
    }
};
int main(int argc, char** argv) {
    QSurfaceFormat format;
    format.setVersion(4, 1);
    format.setProfile(QSurfaceFormat::CoreProfile);
    format.setSwapInterval(1);
    QSurfaceFormat::setDefaultFormat(format);
    QApplication app(argc, argv);
    const auto args = app.arguments();
    const bool test = args.contains("--smoke");
    StagePlayer window(test);
    window.show();
    if (test) QTimer::singleShot(20000, &app, [] { QCoreApplication::exit(3); });
    if (args.size() > 1) window.load(args.last());
    return app.exec();
}
